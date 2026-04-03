"""
商品价格指数模型
"""
from sqlalchemy import Column, Integer, String, Float, ForeignKey
from sqlalchemy.orm import relationship

from app.database import Base


class PriceIndex(Base):
    """商品价格指数表"""
    __tablename__ = "price_indices"
    
    id = Column(Integer, primary_key=True, index=True)
    province_id = Column(Integer, ForeignKey("provinces.id"), nullable=False)
    year = Column(Integer, nullable=False, index=True, comment="年份")
    category = Column(String(50), nullable=False, index=True, comment="商品类别")
    value = Column(Float, nullable=False, comment="价格指数值")
    
    # 关联关系
    province = relationship("Province", back_populates="price_indices")
    
    def __repr__(self):
        return f"<PriceIndex(province_id={self.province_id}, year={self.year}, category={self.category}, value={self.value})>"
