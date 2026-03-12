"""
通知管理 API
"""
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from datetime import datetime
import json

from app.database import get_db
from app.models import NotificationConfig

router = APIRouter()

class NotificationConfigCreate(BaseModel):
    name: str
    channel_type: str  # bark, feishu, telegram, discord, email, wechat, dingtalk, pushdeer
    config_data: Dict[str, Any]  # 存储 JSON 配置
    is_active: bool = True
    retry_count: int = 3
    retry_interval: int = 60

class NotificationConfigUpdate(BaseModel):
    name: Optional[str] = None
    channel_type: Optional[str] = None
    config_data: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None
    retry_count: Optional[int] = None
    retry_interval: Optional[int] = None

class NotificationConfigResponse(BaseModel):
    id: int
    name: str
    channel_type: str
    config_data: Dict[str, Any]
    is_active: bool
    retry_count: int
    retry_interval: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

def send_notification_async(config: NotificationConfig, message: str, title: str = "量化交易通知"):
    """异步发送通知"""
    try:
        import requests
        
        channel_type = config.channel_type
        data = config.config_data
        
        if channel_type == 'bark':
            # Bark 推送支持完整 URL 或分开配置
            webhook_url = data.get('webhook_url', '')
            
            # 如果配置了完整 URL，直接使用
            if webhook_url and 'api.day.app' in webhook_url:
                url = webhook_url.rstrip('/')
            else:
                server_url = data.get('server_url', 'https://api.day.app')
                device_key = data.get('device_key', '')
                url = f"{server_url}/{device_key}".rstrip('/')
            
            payload = {
                "title": title,
                "body": message,
                "sound": "alarm",
                "badge": "1",
                "category": "myNotificationCategory"
            }
            logger.info(f"发送 Bark 推送：{url}")
            resp = requests.post(url, json=payload, timeout=10)
            resp.raise_for_status()
            logger.info(f"Bark 推送成功：{title}")
            
        elif channel_type == 'feishu':
            webhook_url = data.get('webhook_url')
            payload = {
                "msg_type": "text",
                "content": {
                    "text": f"【{title}】\n{message}"
                }
            }
            resp = requests.post(webhook_url, json=payload, timeout=10)
            resp.raise_for_status()
            
        elif channel_type == 'telegram':
            bot_token = data.get('bot_token')
            chat_id = data.get('chat_id')
            url = f"https://api.telegram.org/bot{bot_token}/sendMessage"
            payload = {
                "chat_id": chat_id,
                "text": f"🔔 *{title}*\n\n{message}",
                "parse_mode": "Markdown"
            }
            resp = requests.post(url, json=payload, timeout=10)
            resp.raise_for_status()
            
        elif channel_type == 'discord':
            webhook_url = data.get('webhook_url')
            payload = {
                "content": f"🔔 **{title}**\n\n{message}",
                "embeds": [{
                    "title": title,
                    "description": message,
                    "color": 5814783  # 紫色
                }]
            }
            resp = requests.post(webhook_url, json=payload, timeout=10)
            resp.raise_for_status()
            
        elif channel_type == 'email':
            import smtplib
            from email.mime.text import MIMEText
            from email.mime.multipart import MIMEMultipart
            
            smtp_server = data.get('smtp_server')
            smtp_port = int(data.get('smtp_port', 587))
            sender_email = data.get('sender_email')
            sender_password = data.get('sender_password')
            receiver_email = data.get('receiver_email')
            
            msg = MIMEMultipart()
            msg['From'] = sender_email
            msg['To'] = receiver_email
            msg['Subject'] = title
            
            msg.attach(MIMEText(message, 'plain', 'utf-8'))
            
            server = smtplib.SMTP(smtp_server, smtp_port)
            server.starttls()
            server.login(sender_email, sender_password)
            server.send_message(msg)
            server.quit()
            
        elif channel_type == 'wechat':
            webhook_url = data.get('webhook_url')
            payload = {
                "msgtype": "text",
                "text": {
                    "content": f"【{title}】\n{message}"
                }
            }
            resp = requests.post(webhook_url, json=payload, timeout=10)
            resp.raise_for_status()
            
        elif channel_type == 'dingtalk':
            import hmac
            import hashlib
            import base64
            import urllib.parse
            
            webhook_url = data.get('webhook_url')
            secret = data.get('secret')
            
            if secret:
                timestamp = str(round(datetime.now().timestamp() * 1000))
                secret_enc = secret.encode('utf-8')
                string_to_sign = f'{timestamp}\n{secret}'
                string_to_sign_enc = string_to_sign.encode('utf-8')
                hmac_code = hmac.new(secret_enc, string_to_sign_enc, digestmod=hashlib.sha256).digest()
                sign = urllib.parse.quote_plus(base64.b64encode(hmac_code))
                webhook_url = f"{webhook_url}&timestamp={timestamp}&sign={sign}"
            
            payload = {
                "msgtype": "text",
                "text": {
                    "content": f"【{title}】\n{message}"
                }
            }
            resp = requests.post(webhook_url, json=payload, timeout=10)
            resp.raise_for_status()
            
        elif channel_type == 'pushdeer':
            server_url = data.get('server_url', 'https://api2.pushdeer.com')
            push_key = data.get('push_key')
            url = f"{server_url}/message/push"
            payload = {
                "pushkey": push_key,
                "text": title,
                "desp": message
            }
            resp = requests.post(url, json=payload, timeout=10)
            resp.raise_for_status()
        
        return True
    except Exception as e:
        print(f"发送通知失败：{e}")
        return False

@router.get("/configs/", response_model=List[NotificationConfigResponse])
async def get_notification_configs(
    is_active: Optional[bool] = None,
    channel_type: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """获取通知配置列表"""
    query = db.query(NotificationConfig)
    
    if is_active is not None:
        query = query.filter(NotificationConfig.is_active == is_active)
    if channel_type:
        query = query.filter(NotificationConfig.channel_type == channel_type)
    
    return query.order_by(NotificationConfig.created_at.desc()).all()

@router.post("/configs/", response_model=NotificationConfigResponse)
async def create_notification_config(
    config: NotificationConfigCreate,
    db: Session = Depends(get_db)
):
    """创建通知配置"""
    # 验证渠道类型
    valid_channels = ['bark', 'feishu', 'telegram', 'discord', 'email', 'wechat', 'dingtalk', 'pushdeer']
    if config.channel_type not in valid_channels:
        raise HTTPException(status_code=400, detail=f"不支持的通知渠道：{config.channel_type}")
    
    db_config = NotificationConfig(
        name=config.name,
        channel_type=config.channel_type,
        config_data=config.config_data,
        is_active=config.is_active,
        retry_count=config.retry_count,
        retry_interval=config.retry_interval
    )
    
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    
    return db_config

@router.put("/configs/{config_id}", response_model=NotificationConfigResponse)
async def update_notification_config(
    config_id: int,
    config: NotificationConfigUpdate,
    db: Session = Depends(get_db)
):
    """更新通知配置"""
    db_config = db.query(NotificationConfig).filter(NotificationConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    update_data = config.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_config, field, value)
    
    db.commit()
    db.refresh(db_config)
    
    return db_config

@router.delete("/configs/{config_id}")
async def delete_notification_config(config_id: int, db: Session = Depends(get_db)):
    """删除通知配置"""
    db_config = db.query(NotificationConfig).filter(NotificationConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db.delete(db_config)
    db.commit()
    
    return {"message": "配置已删除"}

@router.put("/configs/{config_id}/toggle")
async def toggle_notification_config(config_id: int, db: Session = Depends(get_db)):
    """切换通知配置状态"""
    db_config = db.query(NotificationConfig).filter(NotificationConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db_config.is_active = not db_config.is_active
    db.commit()
    
    return {
        "message": f"配置已{'启用' if db_config.is_active else '禁用'}",
        "is_active": db_config.is_active
    }

@router.post("/configs/{config_id}/test")
async def test_notification(config_id: int, db: Session = Depends(get_db)):
    """发送测试通知"""
    db_config = db.query(NotificationConfig).filter(NotificationConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    success = send_notification_async(
        db_config,
        "这是一条测试通知\n如果您收到此消息，说明通知配置正确。",
        "🧪 量化交易系统 - 测试通知"
    )
    
    if success:
        return {"message": "测试通知已发送成功"}
    else:
        raise HTTPException(status_code=500, detail="发送失败，请检查配置")

@router.post("/send")
async def send_notification(
    config_id: int,
    message: str,
    title: str = "量化交易通知",
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db)
):
    """发送通知"""
    db_config = db.query(NotificationConfig).filter(NotificationConfig.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    if not db_config.is_active:
        raise HTTPException(status_code=400, detail="配置已禁用")
    
    # 异步发送
    if background_tasks:
        background_tasks.add_task(
            send_notification_async,
            db_config,
            message,
            title
        )
        return {"message": "通知已加入发送队列"}
    else:
        success = send_notification_async(db_config, message, title)
        if success:
            return {"message": "通知发送成功"}
        else:
            raise HTTPException(status_code=500, detail="发送失败")
