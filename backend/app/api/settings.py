"""
系统设置 API
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from loguru import logger
import json
import os

router = APIRouter()

# Docker 环境中使用容器内路径，本地开发使用相对路径
if os.path.exists("/app/settings.json"):
    SETTINGS_FILE = "/app/settings.json"
else:
    SETTINGS_FILE = os.path.expanduser("~/.openclaw/workspace/quant-trading-system/settings.json")

class SettingsResponse(BaseModel):
    timezone: str

class SettingsUpdate(BaseModel):
    timezone: str

def load_settings():
    """加载设置"""
    if os.path.exists(SETTINGS_FILE):
        with open(SETTINGS_FILE, 'r') as f:
            return json.load(f)
    # 默认设置
    return {
        "timezone": "Asia/Shanghai"
    }

def save_settings(settings: dict):
    """保存设置"""
    os.makedirs(os.path.dirname(SETTINGS_FILE), exist_ok=True)
    with open(SETTINGS_FILE, 'w') as f:
        json.dump(settings, f, indent=2)

@router.get("/settings", response_model=SettingsResponse)
async def get_settings():
    """获取系统设置"""
    try:
        settings = load_settings()
        return SettingsResponse(timezone=settings.get("timezone", "Asia/Shanghai"))
    except Exception as e:
        logger.error(f"获取设置失败：{e}")
        raise HTTPException(status_code=500, detail="获取设置失败")

@router.put("/settings", response_model=SettingsResponse)
async def update_settings(settings_update: SettingsUpdate):
    """更新系统设置"""
    try:
        settings = load_settings()
        settings["timezone"] = settings_update.timezone
        save_settings(settings)
        logger.info(f"设置已更新：时区={settings_update.timezone}")
        return SettingsResponse(timezone=settings_update.timezone)
    except Exception as e:
        logger.error(f"更新设置失败：{e}")
        raise HTTPException(status_code=500, detail="更新设置失败")
