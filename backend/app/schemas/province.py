"""
省份相关的Pydantic模型
"""
from pydantic import BaseModel


class ProvinceBase(BaseModel):
    """省份基础模型"""
    name: str
    code: str | None = None
    longitude: float
    latitude: float


class ProvinceCreate(ProvinceBase):
    """创建省份请求模型"""
    pass


class ProvinceResponse(ProvinceBase):
    """省份响应模型"""
    id: int
    
    class Config:
        from_attributes = True


class ProvinceDetail(ProvinceResponse):
    """省份详情响应模型（包含关联数据）"""
    avg_gdp: float | None = None
    latest_mi: float | None = None
    risk_level: str | None = None
