"""
GDP数据模型
"""
from sqlalchemy import Column, Integer, Float, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base


class GDP(Base):
    """GDP数据表"""
    __tablename__ = "gdp_data"
    
    id = Column(Integer, primary_key=True, index=True)
    province_id = Column(Integer, ForeignKey("provinces.id"), nullable=False)
    year = Column(Integer, nullable=False, index=True, comment="年份")
    value = Column(Float, nullable=False, comment="GDP值（亿元）")
    
    # 关联关系
    province = relationship("Province", back_populates="gdp_data")
    
    def __repr__(self):
        return f"<GDP(province_id={self.province_id}, year={self.year}, value={self.value})>"
