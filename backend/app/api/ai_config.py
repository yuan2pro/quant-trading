"""
AI 配置管理 API
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from pydantic import BaseModel
from datetime import datetime
import json

from app.database import get_db
from app.models import AIConfigModel

router = APIRouter()

class AIConfigCreate(BaseModel):
    provider: str  # openai, anthropic, azure, bailian, deepseek, moonshot, zhipu, minimax, custom
    name: str
    config_data: Dict[str, Any]  # 存储 JSON 配置
    is_active: bool = True
    is_default: bool = False
    priority: int = 0

class AIConfigUpdate(BaseModel):
    provider: Optional[str] = None
    name: Optional[str] = None
    config_data: Optional[Dict[str, Any]] = None
    is_active: Optional[bool] = None
    is_default: Optional[bool] = None
    priority: Optional[int] = None

class AIConfigResponse(BaseModel):
    id: int
    provider: str
    name: str
    config_data: Dict[str, Any]
    is_active: bool
    is_default: bool
    priority: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True

@router.get("/", response_model=List[AIConfigResponse])
async def get_ai_configs(
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    """获取 AI 配置列表"""
    query = db.query(AIConfigModel)
    
    if is_active is not None:
        query = query.filter(AIConfigModel.is_active == is_active)
    
    return query.order_by(
        AIConfigModel.is_default.desc(),
        AIConfigModel.priority.desc(),
        AIConfigModel.created_at.desc()
    ).all()

@router.post("/", response_model=AIConfigResponse)
async def create_ai_config(
    config: AIConfigCreate,
    db: Session = Depends(get_db)
):
    """创建 AI 配置"""
    # 验证服务商
    valid_providers = ['openai', 'anthropic', 'azure', 'bailian', 'deepseek', 'moonshot', 'zhipu', 'minimax', 'custom']
    if config.provider not in valid_providers:
        raise HTTPException(status_code=400, detail=f"不支持的服务商：{config.provider}")
    
    # 如果设置为默认，取消其他默认
    if config.is_default:
        db.query(AIConfigModel).update({"is_default": False}).execute()
    
    db_config = AIConfigModel(
        provider=config.provider,
        name=config.name,
        config_data=config.config_data,
        is_active=config.is_active,
        is_default=config.is_default,
        priority=config.priority
    )
    
    db.add(db_config)
    db.commit()
    db.refresh(db_config)
    
    return db_config

@router.put("/{config_id}", response_model=AIConfigResponse)
async def update_ai_config(
    config_id: int,
    config: AIConfigUpdate,
    db: Session = Depends(get_db)
):
    """更新 AI 配置"""
    db_config = db.query(AIConfigModel).filter(AIConfigModel.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    update_data = config.model_dump(exclude_unset=True)
    
    # 如果设置为默认，取消其他默认
    if update_data.get('is_default'):
        db.query(AIConfigModel).filter(AIConfigModel.id != config_id).update({"is_default": False}).execute()
    
    for field, value in update_data.items():
        setattr(db_config, field, value)
    
    db.commit()
    db.refresh(db_config)
    
    return db_config

@router.delete("/{config_id}")
async def delete_ai_config(config_id: int, db: Session = Depends(get_db)):
    """删除 AI 配置"""
    db_config = db.query(AIConfigModel).filter(AIConfigModel.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db.delete(db_config)
    db.commit()
    
    return {"message": "配置已删除"}

@router.put("/{config_id}/toggle")
async def toggle_ai_config(config_id: int, db: Session = Depends(get_db)):
    """切换 AI 配置状态"""
    db_config = db.query(AIConfigModel).filter(AIConfigModel.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    db_config.is_active = not db_config.is_active
    db.commit()
    
    return {
        "message": f"配置已{'启用' if db_config.is_active else '禁用'}",
        "is_active": db_config.is_active
    }

@router.post("/{config_id}/set-default")
async def set_default_ai_config(config_id: int, db: Session = Depends(get_db)):
    """设置默认 AI 配置"""
    db_config = db.query(AIConfigModel).filter(AIConfigModel.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    # 取消所有默认
    db.query(AIConfigModel).update({"is_default": False}).execute()
    
    # 设置新的默认
    db_config.is_default = True
    db.commit()
    
    return {"message": "已设置为默认服务商", "is_default": True}

@router.post("/{config_id}/test")
async def test_ai_config(config_id: int, db: Session = Depends(get_db)):
    """测试 AI 配置连接"""
    db_config = db.query(AIConfigModel).filter(AIConfigModel.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    try:
        import requests
        
        provider = db_config.provider
        data = db_config.config_data
        
        api_key = data.get('api_key')
        base_url = data.get('base_url', '')
        
        if provider == 'openai':
            # 测试 OpenAI
            resp = requests.get(
                f"{base_url}/models",
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "OpenAI 连接成功", "success": True}
        
        elif provider == 'anthropic':
            # 测试 Anthropic (Claude)
            resp = requests.get(
                f"{base_url}/v1/models",
                headers={
                    "x-api-key": api_key,
                    "anthropic-version": "2023-06-01"
                },
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "Anthropic 连接成功", "success": True}
        
        elif provider == 'bailian':
            # 测试阿里云百炼
            resp = requests.get(
                f"{base_url}/models",
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=10
            )
            # 百炼可能没有 models 接口，测试一个简单的请求
            if resp.status_code in [200, 404]:
                return {"message": "阿里云百炼连接成功", "success": True}
            resp.raise_for_status()
        
        elif provider == 'deepseek':
            # 测试 DeepSeek
            resp = requests.get(
                f"{base_url}/models",
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "DeepSeek 连接成功", "success": True}
        
        elif provider == 'moonshot':
            # 测试月之暗面
            resp = requests.get(
                f"{base_url}/models",
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "月之暗面连接成功", "success": True}
        
        elif provider == 'zhipu':
            # 测试智谱 AI
            resp = requests.get(
                f"{base_url}/models",
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "智谱 AI 连接成功", "success": True}
        
        elif provider == 'minimax':
            # 测试 MiniMax
            resp = requests.get(
                f"{base_url}/models",
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "MiniMax 连接成功", "success": True}
        
        elif provider == 'azure':
            # 测试 Azure OpenAI
            deployment_name = data.get('deployment_name', '')
            resp = requests.get(
                f"{base_url}/openai/deployments/{deployment_name}",
                headers={"api-key": api_key},
                timeout=10
            )
            resp.raise_for_status()
            return {"message": "Azure OpenAI 连接成功", "success": True}
        
        else:
            # 自定义服务商，测试基础 URL
            resp = requests.get(base_url, timeout=10)
            resp.raise_for_status()
            return {"message": f"{db_config.name} 连接成功", "success": True}
                
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=500, detail="连接超时")
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"连接失败：{str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"测试失败：{str(e)}")

@router.get("/default")
async def get_default_ai_config(db: Session = Depends(get_db)):
    """获取默认 AI 配置"""
    config = db.query(AIConfigModel).filter(
        AIConfigModel.is_default == True,
        AIConfigModel.is_active == True
    ).first()
    
    if not config:
        # 返回第一个活跃的配置
        config = db.query(AIConfigModel).filter(
            AIConfigModel.is_active == True
        ).first()
    
    if not config:
        raise HTTPException(status_code=404, detail="没有可用的 AI 配置")
    
    return config

class ChatRequest(BaseModel):
    messages: List[Dict[str, str]]  # [{role: "user", content: "hello"}, ...]

@router.post("/{config_id}/chat")
async def chat(
    config_id: int,
    request: ChatRequest,
    db: Session = Depends(get_db)
):
    """与 AI 聊天"""
    import requests
    
    db_config = db.query(AIConfigModel).filter(AIConfigModel.id == config_id).first()
    if not db_config:
        raise HTTPException(status_code=404, detail="配置不存在")
    
    if not db_config.is_active:
        raise HTTPException(status_code=400, detail="该配置已禁用")
    
    try:
        api_key = db_config.config_data.get('api_key', '')
        base_url = db_config.config_data.get('base_url', '')
        models = db_config.config_data.get('models', [])
        model = models[0] if models else 'gpt-3.5-turbo'  # 默认使用第一个模型
        
        # 构建请求
        chat_url = f"{base_url}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}"
        }
        
        payload = {
            "model": model,
            "messages": request.messages,
            "temperature": 0.7,
            "max_tokens": 2048
        }
        
        # 发送请求
        resp = requests.post(chat_url, json=payload, headers=headers, timeout=60)
        resp.raise_for_status()
        
        result = resp.json()
        response_content = result['choices'][0]['message']['content']
        
        return {
            "response": response_content,
            "model": model,
            "usage": result.get('usage', {})
        }
        
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=500, detail="请求超时，请重试")
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=500, detail=f"请求失败：{str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"聊天失败：{str(e)}")
