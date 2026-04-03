"""
经济权重矩阵计算模块

实现基于GDP差异的经济权重矩阵计算：
- 经济距离: d_ij^e = 1 / (|GDP_i_avg - GDP_j_avg| + 1)
- 经济权重: W_ij^e = (1/d_ij^e^2) / sum(1/d_ij^e^2)
"""
import numpy as np
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.province import Province
from app.models.gdp import GDP


def calculate_avg_gdp_by_province(db: Session, year_start: int | None = None, year_end: int | None = None) -> dict[int, float]:
    """
    计算各省份的平均GDP
    
    Args:
        db: 数据库会话
        year_start: 起始年份（可选）
        year_end: 结束年份（可选）
    
    Returns:
        {province_id: avg_gdp} 字典
    """
    query = db.query(GDP.province_id, func.avg(GDP.value).label("avg_gdp"))
    
    if year_start:
        query = query.filter(GDP.year >= year_start)
    if year_end:
        query = query.filter(GDP.year <= year_end)
    
    query = query.group_by(GDP.province_id)
    
    results = query.all()
    return {r.province_id: r.avg_gdp for r in results}


def build_eco_distance_matrix(avg_gdp_values: list[float]) -> np.ndarray:
    """
    构建经济距离矩阵
    
    d_ij^e = 1 / (|GDP_i - GDP_j| + 1)
    
    Args:
        avg_gdp_values: 各省份平均GDP列表
    
    Returns:
        n x n 经济距离矩阵
    """
    n = len(avg_gdp_values)
    gdp_array = np.array(avg_gdp_values)
    
    # 计算GDP差异矩阵
    gdp_diff = np.abs(gdp_array[:, np.newaxis] - gdp_array[np.newaxis, :])
    
    # 经济距离
    eco_distance = 1.0 / (gdp_diff + 1)
    
    return eco_distance


def build_eco_weight_matrix(avg_gdp_values: list[float]) -> np.ndarray:
    """
    构建经济权重矩阵 W^e
    
    W_ij^e = (1/d_ij^e^2) / sum_j(1/d_ij^e^2)
    
    注意：这里的公式与技术说明书一致
    由于 d_ij^e = 1/(|GDP_i - GDP_j| + 1)，
    所以 1/d_ij^e^2 = (|GDP_i - GDP_j| + 1)^2
    
    Args:
        avg_gdp_values: 各省份平均GDP列表
    
    Returns:
        n x n 标准化经济权重矩阵
    """
    n = len(avg_gdp_values)
    eco_distance = build_eco_distance_matrix(avg_gdp_values)
    
    # 1 / d^2
    with np.errstate(divide='ignore'):
        inv_sq_matrix = 1.0 / (eco_distance ** 2)
    
    # 对角线设为0
    np.fill_diagonal(inv_sq_matrix, 0)
    
    # 处理无穷大
    inv_sq_matrix = np.nan_to_num(inv_sq_matrix, nan=0.0, posinf=0.0, neginf=0.0)
    
    # 行标准化
    row_sums = inv_sq_matrix.sum(axis=1, keepdims=True)
    row_sums = np.where(row_sums == 0, 1, row_sums)
    weight_matrix = inv_sq_matrix / row_sums
    
    return weight_matrix


def get_eco_weight_matrix_from_db(
    db: Session, 
    year_start: int | None = None, 
    year_end: int | None = None
) -> tuple[list[str], np.ndarray]:
    """
    从数据库获取数据并计算经济权重矩阵
    
    Args:
        db: 数据库会话
        year_start: 起始年份
        year_end: 结束年份
    
    Returns:
        (省份名称列表, 经济权重矩阵)
    """
    # 获取所有省份
    provinces = db.query(Province).order_by(Province.id).all()
    if not provinces:
        return [], np.array([])
    
    # 计算平均GDP
    avg_gdp_dict = calculate_avg_gdp_by_province(db, year_start, year_end)
    
    # 按省份ID顺序排列GDP
    province_names = []
    avg_gdp_values = []
    
    for province in provinces:
        province_names.append(province.name)
        avg_gdp_values.append(avg_gdp_dict.get(province.id, 0.0))
    
    # 构建权重矩阵
    weight_matrix = build_eco_weight_matrix(avg_gdp_values)
    
    return province_names, weight_matrix
