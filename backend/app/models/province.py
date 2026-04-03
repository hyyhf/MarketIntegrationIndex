"""
省份信息模型
"""
from sqlalchemy import Column, Integer, String, Float
from sqlalchemy.orm import relationship

from app.database import Base


class Province(Base):
    """省份信息表"""
    __tablename__ = "provinces"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False, comment="省份名称")
    code = Column(String(10), unique=True, nullable=True, comment="省份代码")
    longitude = Column(Float, nullable=False, comment="经度")
    latitude = Column(Float, nullable=False, comment="纬度")
    
    # 关联关系
    price_indices = relationship("PriceIndex", back_populates="province")
    gdp_data = relationship("GDP", back_populates="province")
    assessments = relationship("AssessmentResult", back_populates="province")
    
    def __repr__(self):
        return f"<Province(name={self.name}, lon={self.longitude}, lat={self.latitude})>"
