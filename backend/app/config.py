"""
应用配置管理模块
"""
from pathlib import Path
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    """系统配置"""
    
    # 项目路径
    PROJECT_ROOT: Path = Path(__file__).resolve().parent.parent
    DATABASE_PATH: Path = PROJECT_ROOT / "data" / "market_integration.db"
    SOURCE_DATA_PATH: Path = PROJECT_ROOT.parent / "source-data"
    
    # API配置
    API_V1_PREFIX: str = "/api/v1"
    PROJECT_NAME: str = "区域市场一体化动态评估预警系统"
    DEBUG: bool = True
    
    # 算法默认参数
    DEFAULT_LAMBDA: float = 0.1  # 地理权重分类比例参数
    EARTH_RADIUS_KM: float = 6378.2  # 地球半径（千米）
    
    # 预警阈值配置（历史数据不足时的备用默认值）
    # 注意：系统现采用历史分位法动态计算风险阈值，以下值仅在历史数据不足4条时使用
    ALERT_THRESHOLD_HIGH: float = 0.5  # 备用：MI < 此值为高风险
    ALERT_THRESHOLD_MEDIUM: float = 0.8  # 备用：MI > 此值为低风险
    
    # 商品分类
    COMMODITY_CATEGORIES: list[str] = [
        "食品类", "饮料烟酒类", "服装鞋帽类", "纺织品类", 
        "日用品类", "家用电器及音像器材类", "文化办公用品类", 
        "书报杂志及电子出版物类", "体育娱乐用品类", "交通通信用品类",
        "家具类", "化妆品类", "金银珠宝类", "中西药品及医疗保健用品类",
        "建筑材料及五金电料类", "燃料类"
    ]
    
    # AI模型配置
    OPENAI_BASE_URL: str = "https://api.deepseek.com/v1"
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL_NAME: str = "deepseek-chat"
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
