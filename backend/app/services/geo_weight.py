"""
地理权重矩阵计算模块

实现基于球面距离的地理权重矩阵计算：
- 球面距离公式: d_ij = R * arccos[cos(lat_i)cos(lat_j)cos(lon_i - lon_j) + sin(lat_i)sin(lat_j)]
- 地理权重: W_ij = (1/d_ij^2) / sum(1/d_ij^2)
"""
import numpy as np
from sqlalchemy.orm import Session

from app.config import settings
from app.models.province import Province


def calculate_spherical_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    计算两点间的球面距离（Haversine公式变体）
    
    Args:
        lat1, lon1: 第一个点的纬度和经度（度）
        lat2, lon2: 第二个点的纬度和经度（度）
    
    Returns:
        距离（千米）
    """
    # 转换为弧度
    lat1_rad = np.radians(lat1)
    lat2_rad = np.radians(lat2)
    lon1_rad = np.radians(lon1)
    lon2_rad = np.radians(lon2)
    
    # 球面距离公式
    # d = R * arccos[cos(lat1)cos(lat2)cos(lon1-lon2) + sin(lat1)sin(lat2)]
    cos_angle = (np.cos(lat1_rad) * np.cos(lat2_rad) * np.cos(lon1_rad - lon2_rad) + 
                 np.sin(lat1_rad) * np.sin(lat2_rad))
    
    # 处理数值精度问题
    cos_angle = np.clip(cos_angle, -1.0, 1.0)
    
    distance = settings.EARTH_RADIUS_KM * np.arccos(cos_angle)
    
    return distance


def build_geo_distance_matrix(provinces: list[Province]) -> np.ndarray:
    """
    构建省份间地理距离矩阵
    
    Args:
        provinces: 省份列表
    
    Returns:
        n x n 距离矩阵
    """
    n = len(provinces)
    distance_matrix = np.zeros((n, n))
    
    for i in range(n):
        for j in range(n):
            if i != j:
                distance_matrix[i, j] = calculate_spherical_distance(
                    provinces[i].latitude, provinces[i].longitude,
                    provinces[j].latitude, provinces[j].longitude
                )
            else:
                distance_matrix[i, j] = 0.0
    
    return distance_matrix


def build_geo_weight_matrix(provinces: list[Province]) -> np.ndarray:
    """
    构建地理权重矩阵 W^g
    
    W_ij = (1/d_ij^2) / sum_j(1/d_ij^2)
    
    Args:
        provinces: 省份列表
    
    Returns:
        n x n 标准化地理权重矩阵
    """
    n = len(provinces)
    distance_matrix = build_geo_distance_matrix(provinces)
    
    # 计算距离倒数平方
    # 避免除零，对角线设为inf
    with np.errstate(divide='ignore'):
        inv_sq_matrix = 1.0 / (distance_matrix ** 2)
    
    # 对角线设为0（自己到自己的权重为0）
    np.fill_diagonal(inv_sq_matrix, 0)
    
    # 将inf替换为0
    inv_sq_matrix = np.nan_to_num(inv_sq_matrix, nan=0.0, posinf=0.0, neginf=0.0)
    
    # 行标准化
    row_sums = inv_sq_matrix.sum(axis=1, keepdims=True)
    row_sums = np.where(row_sums == 0, 1, row_sums)  # 避免除零
    weight_matrix = inv_sq_matrix / row_sums
    
    return weight_matrix


def get_geo_weight_matrix_from_db(db: Session) -> tuple[list[str], np.ndarray]:
    """
    从数据库获取省份并计算地理权重矩阵
    
    Args:
        db: 数据库会话
    
    Returns:
        (省份名称列表, 地理权重矩阵)
    """
    provinces = db.query(Province).order_by(Province.id).all()
    
    if not provinces:
        return [], np.array([])
    
    province_names = [p.name for p in provinces]
    weight_matrix = build_geo_weight_matrix(provinces)
    
    return province_names, weight_matrix
