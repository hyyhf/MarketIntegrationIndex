"""
数据导入服务模块
"""
import pandas as pd
from pathlib import Path
from sqlalchemy.orm import Session

from app.config import settings
from app.models.province import Province
from app.models.price_index import PriceIndex
from app.models.gdp import GDP
from app.models.assessment import SystemConfig


def import_geo_data(db: Session, file_path: Path = None) -> int:
    """
    导入地区经纬度数据
    
    Args:
        db: 数据库会话
        file_path: Excel文件路径
    
    Returns:
        导入的记录数
    """
    file_path = file_path or settings.SOURCE_DATA_PATH / "各省省会经纬度.xlsx"
    
    df = pd.read_excel(file_path)
    
    # 数据格式: 第一列是"地区"标识，其余列是各省份名称
    # 第一行是经度，第二行是纬度
    
    count = 0
    for col in df.columns[1:]:  # 跳过第一列
        province_name = col.strip()
        
        # 获取经纬度
        longitude = df.iloc[0][col]  # 第一行是经度
        latitude = df.iloc[1][col]   # 第二行是纬度
        
        # 跳过无效数据
        if pd.isna(longitude) or pd.isna(latitude):
            continue
        
        # 检查是否已存在
        existing = db.query(Province).filter(Province.name == province_name).first()
        
        if existing:
            existing.longitude = float(longitude)
            existing.latitude = float(latitude)
        else:
            province = Province(
                name=province_name,
                longitude=float(longitude),
                latitude=float(latitude)
            )
            db.add(province)
        
        count += 1
    
    db.commit()
    return count


def import_gdp_data(db: Session, file_path: Path = None) -> int:
    """
    导入GDP数据
    
    Args:
        db: 数据库会话
        file_path: Excel文件路径
    
    Returns:
        导入的记录数
    """
    file_path = file_path or settings.SOURCE_DATA_PATH / "分省年度GDP数据.xls"
    
    df = pd.read_excel(file_path)
    
    # 获取省份ID映射
    provinces = {p.name: p.id for p in db.query(Province).all()}
    
    count = 0
    for _, row in df.iterrows():
        year_str = str(row.iloc[0])  # 第一列是年份
        
        # 提取年份数字
        try:
            year = int(''.join(filter(str.isdigit, year_str)))
        except ValueError:
            continue
        
        for col in df.columns[1:]:
            province_name = col.strip()
            
            if province_name not in provinces:
                continue
            
            value = row[col]
            if pd.isna(value):
                continue
            
            province_id = provinces[province_name]
            
            # 检查是否已存在
            existing = db.query(GDP).filter(
                GDP.province_id == province_id,
                GDP.year == year
            ).first()
            
            if existing:
                existing.value = float(value)
            else:
                gdp = GDP(
                    province_id=province_id,
                    year=year,
                    value=float(value)
                )
                db.add(gdp)
            
            count += 1
    
    db.commit()
    return count


def import_price_index_data(db: Session, category: str, file_path: Path) -> int:
    """
    导入单个商品类别的价格指数数据
    
    Args:
        db: 数据库会话
        category: 商品类别名称
        file_path: Excel文件路径
    
    Returns:
        导入的记录数
    """
    df = pd.read_excel(file_path)
    
    # 获取省份ID映射
    provinces = {p.name: p.id for p in db.query(Province).all()}
    
    count = 0
    for _, row in df.iterrows():
        year_str = str(row.iloc[0])  # 第一列是年份
        
        # 提取年份数字
        try:
            year = int(''.join(filter(str.isdigit, year_str)))
        except ValueError:
            continue
        
        for col in df.columns[1:]:
            province_name = col.strip()
            
            if province_name not in provinces:
                continue
            
            value = row[col]
            if pd.isna(value):
                continue
            
            province_id = provinces[province_name]
            
            # 检查是否已存在
            existing = db.query(PriceIndex).filter(
                PriceIndex.province_id == province_id,
                PriceIndex.year == year,
                PriceIndex.category == category
            ).first()
            
            if existing:
                existing.value = float(value)
            else:
                price_index = PriceIndex(
                    province_id=province_id,
                    year=year,
                    category=category,
                    value=float(value)
                )
                db.add(price_index)
            
            count += 1
    
    db.commit()
    return count


def import_all_price_indices(db: Session) -> int:
    """
    导入所有商品类别的价格指数数据
    
    Args:
        db: 数据库会话
    
    Returns:
        导入的总记录数
    """
    total_count = 0
    
    for category in settings.COMMODITY_CATEGORIES:
        file_path = settings.SOURCE_DATA_PATH / f"{category}.xlsx"
        
        if file_path.exists():
            count = import_price_index_data(db, category, file_path)
            total_count += count
            print(f"Imported {count} records for {category}")
        else:
            print(f"File not found: {file_path}")
    
    return total_count


def import_all_data(db: Session) -> dict:
    """
    导入所有原始数据
    
    Args:
        db: 数据库会话
    
    Returns:
        各类数据导入统计
    """
    results = {}
    
    # 1. 先导入地区经纬度（创建省份记录）
    results["provinces"] = import_geo_data(db)
    print(f"Imported {results['provinces']} provinces")
    
    # 2. 导入GDP数据
    results["gdp"] = import_gdp_data(db)
    print(f"Imported {results['gdp']} GDP records")
    
    # 3. 导入价格指数数据
    results["price_indices"] = import_all_price_indices(db)
    print(f"Imported {results['price_indices']} price index records")
    
    # 4. 初始化系统配置
    init_system_config(db)
    
    return results


def init_system_config(db: Session):
    """初始化系统配置项"""
    default_configs = [
        ("lambda_param", str(settings.DEFAULT_LAMBDA), "地理权重比例参数"),
        ("high_threshold", str(settings.ALERT_THRESHOLD_HIGH), "高风险阈值"),
        ("medium_threshold", str(settings.ALERT_THRESHOLD_MEDIUM), "中风险阈值"),
    ]
    
    for key, value, description in default_configs:
        existing = db.query(SystemConfig).filter(SystemConfig.key == key).first()
        if not existing:
            config = SystemConfig(key=key, value=value, description=description)
            db.add(config)
    
    db.commit()
