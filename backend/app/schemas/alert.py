"""
预警相关的Pydantic模型
"""
from datetime import datetime
from pydantic import BaseModel


class AlertItem(BaseModel):
    """单个预警项"""
    province_id: int
    province_name: str
    year: int
    mi_index: float
    risk_level: str  # high, medium, low
    trend: str | None = None  # up, down, stable


class AlertListResponse(BaseModel):
    """预警列表响应"""
    alerts: list[AlertItem]
    total: int
    high_count: int
    medium_count: int


class AlertStatistics(BaseModel):
    """预警统计"""
    year: int
    high_risk_provinces: list[str]
    medium_risk_provinces: list[str]
    low_risk_provinces: list[str]
    avg_mi: float
    min_mi: float
    max_mi: float


class AlertThresholdConfig(BaseModel):
    """预警阈值配置"""
    high_threshold: float = 0.5
    medium_threshold: float = 0.8


class ConfigUpdateRequest(BaseModel):
    """配置更新请求"""
    lambda_param: float | None = None
    high_threshold: float | None = None
    medium_threshold: float | None = None
