"""
评估结果模型
"""
from datetime import datetime
from sqlalchemy import Column, Integer, Float, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base


class AssessmentResult(Base):
    """市场一体化评估结果表"""
    __tablename__ = "assessment_results"
    
    id = Column(Integer, primary_key=True, index=True)
    province_id = Column(Integer, ForeignKey("provinces.id"), nullable=False)
    year = Column(Integer, nullable=False, index=True, comment="年份")
    lambda_param = Column(Float, nullable=False, default=0.1, comment="lambda参数值")
    mi_index = Column(Float, nullable=False, comment="市场一体化指数")
    seg_index = Column(Float, nullable=False, comment="市场分割度指数")
    risk_level = Column(String(20), nullable=False, comment="风险等级: high/medium/low")
    calculated_at = Column(DateTime, default=datetime.utcnow, comment="计算时间")
    
    # 关联关系
    province = relationship("Province", back_populates="assessments")
    
    def __repr__(self):
        return f"<AssessmentResult(province_id={self.province_id}, year={self.year}, MI={self.mi_index}, risk={self.risk_level})>"


class SystemConfig(Base):
    """系统配置表"""
    __tablename__ = "system_config"
    
    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(50), unique=True, nullable=False, comment="配置键")
    value = Column(String(255), nullable=False, comment="配置值")
    description = Column(String(255), nullable=True, comment="配置说明")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def __repr__(self):
        return f"<SystemConfig(key={self.key}, value={self.value})>"
