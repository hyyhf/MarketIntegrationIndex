"""
评估相关的Pydantic模型
"""
from datetime import datetime
from pydantic import BaseModel, Field


class AssessmentRequest(BaseModel):
    """评估请求模型"""
    year: int | None = None  # 不填则计算所有年份
    lambda_param: float = Field(default=0.1, ge=0.0, le=1.0, description="地理权重比例参数")
    province_ids: list[int] | None = None  # 不填则计算所有省份


class AssessmentResultResponse(BaseModel):
    """单个评估结果响应"""
    id: int
    province_id: int
    province_name: str
    year: int
    lambda_param: float
    mi_index: float
    seg_index: float
    risk_level: str
    calculated_at: datetime
    
    class Config:
        from_attributes = True


class AssessmentSummary(BaseModel):
    """评估汇总统计"""
    year: int
    total_provinces: int
    avg_mi_index: float
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int


class AssessmentListResponse(BaseModel):
    """评估结果列表响应"""
    results: list[AssessmentResultResponse]
    summary: AssessmentSummary


class CalculateResponse(BaseModel):
    """计算响应模型"""
    success: bool
    message: str
    calculated_count: int
    time_elapsed: float


class MatrixResponse(BaseModel):
    """权重矩阵响应"""
    provinces: list[str]
    matrix: list[list[float]]
    matrix_type: str  # "geo" 或 "eco"
