"""
配置管理API路由
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel

from app.database import get_db
from app.config import settings
from app.models.assessment import SystemConfig
from app.schemas.alert import ConfigUpdateRequest

router = APIRouter(prefix="/config", tags=["config"])


class SystemParameters(BaseModel):
    """系统参数响应"""
    lambda_param: float
    high_threshold: float
    medium_threshold: float
    commodity_categories: list[str]


@router.get("/parameters", response_model=SystemParameters)
def get_parameters(db: Session = Depends(get_db)):
    """获取当前系统参数"""
    configs = {c.key: c.value for c in db.query(SystemConfig).all()}
    
    return SystemParameters(
        lambda_param=float(configs.get("lambda_param", settings.DEFAULT_LAMBDA)),
        high_threshold=float(configs.get("high_threshold", settings.ALERT_THRESHOLD_HIGH)),
        medium_threshold=float(configs.get("medium_threshold", settings.ALERT_THRESHOLD_MEDIUM)),
        commodity_categories=settings.COMMODITY_CATEGORIES
    )


@router.put("/parameters")
def update_parameters(request: ConfigUpdateRequest, db: Session = Depends(get_db)):
    """更新系统参数"""
    updates = {}
    
    if request.lambda_param is not None:
        _update_config(db, "lambda_param", str(request.lambda_param))
        updates["lambda_param"] = request.lambda_param
    
    if request.high_threshold is not None:
        _update_config(db, "high_threshold", str(request.high_threshold))
        updates["high_threshold"] = request.high_threshold
    
    if request.medium_threshold is not None:
        _update_config(db, "medium_threshold", str(request.medium_threshold))
        updates["medium_threshold"] = request.medium_threshold
    
    db.commit()
    
    return {
        "success": True,
        "message": "Parameters updated successfully",
        "updated": updates
    }


def _update_config(db: Session, key: str, value: str):
    """更新或创建配置项"""
    config = db.query(SystemConfig).filter(SystemConfig.key == key).first()
    
    if config:
        config.value = value
    else:
        config = SystemConfig(key=key, value=value)
        db.add(config)


@router.get("/defaults")
def get_defaults():
    """获取默认配置值"""
    return {
        "lambda_param": settings.DEFAULT_LAMBDA,
        "high_threshold": settings.ALERT_THRESHOLD_HIGH,
        "medium_threshold": settings.ALERT_THRESHOLD_MEDIUM,
        "earth_radius_km": settings.EARTH_RADIUS_KM
    }
