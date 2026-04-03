"""
市场一体化指数综合评估模块

实现核心指标计算：
- 综合空间权重: w_ij = lambda * W_ij^g + (1-lambda) * W_ij^e
- 价格波动: delta_Q = |ln(p_it/p_jt) - ln(p_i(t-1)/p_j(t-1))|
- 相对价格方差: var(q_ijt)
- 市场分割度: Seg_it = sum(w_ij * var(q_ijt))
- 市场一体化指数: MI_it = 1 / Seg_it
"""
import numpy as np
from sqlalchemy.orm import Session
from datetime import datetime

from app.config import settings
from app.models.province import Province
from app.models.price_index import PriceIndex
from app.models.assessment import AssessmentResult
from app.services.geo_weight import build_geo_weight_matrix
from app.services.eco_weight import build_eco_weight_matrix, calculate_avg_gdp_by_province


def get_combined_weight_matrix(
    geo_weight: np.ndarray,
    eco_weight: np.ndarray,
    lambda_param: float
) -> np.ndarray:
    """
    计算综合空间权重矩阵
    
    w_ij = lambda * W_ij^g + (1 - lambda) * W_ij^e
    
    Args:
        geo_weight: 地理权重矩阵
        eco_weight: 经济权重矩阵
        lambda_param: 地理权重比例参数
    
    Returns:
        综合权重矩阵
    """
    return lambda_param * geo_weight + (1 - lambda_param) * eco_weight


def calculate_price_log_diff(prices_t: np.ndarray, prices_t_1: np.ndarray) -> np.ndarray:
    """
    计算价格比值对数的一阶差分
    
    delta_Q_ij = |ln(p_i,t/p_j,t) - ln(p_i,t-1/p_j,t-1)|
    
    Args:
        prices_t: t期各省份价格指数
        prices_t_1: t-1期各省份价格指数
    
    Returns:
        n x n 价格波动矩阵
    """
    n = len(prices_t)
    
    # 计算ln(p_i/p_j) 矩阵
    with np.errstate(divide='ignore', invalid='ignore'):
        log_ratio_t = np.log(prices_t[:, np.newaxis] / prices_t[np.newaxis, :])
        log_ratio_t_1 = np.log(prices_t_1[:, np.newaxis] / prices_t_1[np.newaxis, :])
    
    # 处理无效值
    log_ratio_t = np.nan_to_num(log_ratio_t, nan=0.0, posinf=0.0, neginf=0.0)
    log_ratio_t_1 = np.nan_to_num(log_ratio_t_1, nan=0.0, posinf=0.0, neginf=0.0)
    
    # 一阶差分的绝对值
    delta_q = np.abs(log_ratio_t - log_ratio_t_1)
    
    return delta_q


def calculate_relative_variance(delta_q_matrices: list[np.ndarray]) -> np.ndarray:
    """
    计算相对价格方差
    
    q_ijk = delta_Q_ijk - mean(delta_Q_k)
    var(q_ij) = sum((q_ijk - mean(q_ijk))^2) / (k-1)
    
    Args:
        delta_q_matrices: 各商品类别的价格波动矩阵列表
    
    Returns:
        n x n 相对价格方差矩阵
    """
    if not delta_q_matrices:
        return np.array([])
    
    n = delta_q_matrices[0].shape[0]
    k = len(delta_q_matrices)
    
    if k <= 1:
        return np.zeros((n, n))
    
    # 堆叠所有商品类别的矩阵
    stacked = np.stack(delta_q_matrices, axis=0)  # shape: (k, n, n)
    
    # 计算各商品类别的全国平均波动
    category_means = stacked.mean(axis=(1, 2), keepdims=True)  # shape: (k, 1, 1)
    
    # 相对波动
    relative_q = stacked - category_means  # shape: (k, n, n)
    
    # 计算方差 (沿商品类别维度)
    q_mean = relative_q.mean(axis=0, keepdims=True)  # shape: (1, n, n)
    variance = ((relative_q - q_mean) ** 2).sum(axis=0) / (k - 1)  # shape: (n, n)
    
    return variance


def calculate_seg_index(
    combined_weight: np.ndarray,
    variance_matrix: np.ndarray
) -> np.ndarray:
    """
    计算市场分割度指数
    
    Seg_i = sum_j(w_ij * var(q_ij))
    
    Args:
        combined_weight: 综合权重矩阵
        variance_matrix: 相对价格方差矩阵
    
    Returns:
        各省份的市场分割度指数数组
    """
    seg_index = (combined_weight * variance_matrix).sum(axis=1)
    return seg_index


def calculate_mi_index(seg_index: np.ndarray) -> np.ndarray:
    """
    计算市场一体化指数
    
    MI_i = sqrt(1 / Seg_i)
    
    使用开方运算将较大的原始值缩放到更合理的范围
    
    Args:
        seg_index: 市场分割度指数数组
    
    Returns:
        各省份的市场一体化指数数组
    """
    with np.errstate(divide='ignore'):
        mi_index = 1.0 / seg_index
    
    # 处理除零情况（Seg=0意味着完全一体化）
    mi_index = np.where(np.isinf(mi_index), 999999.0, mi_index)
    mi_index = np.where(np.isnan(mi_index), 0.0, mi_index)
    
    # 开方运算，使数值更加合理
    mi_index = np.sqrt(mi_index)
    
    return mi_index


def calculate_quantile_from_array(mi_values: np.ndarray) -> tuple[float, float]:
    """
    从MI值数组计算分位数阈值
    
    Args:
        mi_values: MI指数值数组
    
    Returns:
        (q25, q75): 下四分位数和上四分位数
    """
    # 过滤掉无效值
    valid_values = mi_values[(mi_values < 999999.0) & (~np.isnan(mi_values))]
    
    if len(valid_values) < 4:
        return (settings.ALERT_THRESHOLD_HIGH, settings.ALERT_THRESHOLD_MEDIUM)
    
    q25 = float(np.percentile(valid_values, 25))
    q75 = float(np.percentile(valid_values, 75))
    
    return (q25, q75)


def calculate_quantile_by_year(db: Session, year: int, current_mi_values: np.ndarray = None) -> tuple[float, float]:
    """
    按年份计算分位数阈值（使用当年数据）
    
    采用当年所有省份的MI数据计算分位数：
    - 下四分位数 (25%): 低于此值为高风险
    - 上四分位数 (75%): 高于此值为低风险
    
    Args:
        db: 数据库会话
        year: 目标年份
        current_mi_values: 当前计算的MI指数值（用于实时计算场景）
    
    Returns:
        (q25, q75): 下四分位数阈值和上四分位数阈值
    """
    # 优先使用当前计算的值
    if current_mi_values is not None and len(current_mi_values) >= 4:
        return calculate_quantile_from_array(current_mi_values)
    
    # 从数据库获取当年的MI指数值
    year_results = db.query(AssessmentResult.mi_index).filter(
        AssessmentResult.year == year
    ).all()
    
    mi_values = [r.mi_index for r in year_results if r.mi_index is not None and r.mi_index < 999999.0]
    
    if len(mi_values) < 4:
        return (settings.ALERT_THRESHOLD_HIGH, settings.ALERT_THRESHOLD_MEDIUM)
    
    return calculate_quantile_from_array(np.array(mi_values))


def calculate_quantile_by_year_range(
    db: Session, 
    year_start: int, 
    year_end: int,
    current_mi_values: np.ndarray = None
) -> tuple[float, float]:
    """
    按时间范围计算分位数阈值
    
    采用指定年份范围内所有数据计算分位数：
    - 下四分位数 (25%): 低于此值为高风险
    - 上四分位数 (75%): 高于此值为低风险
    
    Args:
        db: 数据库会话
        year_start: 起始年份（含）
        year_end: 结束年份（含）
        current_mi_values: 当前计算的MI指数值（可选，用于补充）
    
    Returns:
        (q25, q75): 下四分位数阈值和上四分位数阈值
    """
    # 从数据库获取时间范围内的MI指数值
    range_results = db.query(AssessmentResult.mi_index).filter(
        AssessmentResult.year >= year_start,
        AssessmentResult.year <= year_end
    ).all()
    
    mi_values = [r.mi_index for r in range_results if r.mi_index is not None and r.mi_index < 999999.0]
    
    # 如果有当前计算的值，也加入统计
    if current_mi_values is not None:
        valid_current = current_mi_values[(current_mi_values < 999999.0) & (~np.isnan(current_mi_values))]
        mi_values.extend(valid_current.tolist())
    
    if len(mi_values) < 4:
        return (settings.ALERT_THRESHOLD_HIGH, settings.ALERT_THRESHOLD_MEDIUM)
    
    return calculate_quantile_from_array(np.array(mi_values))


def evaluate_risk_level(mi_value: float, q25: float = None, q75: float = None) -> str:
    """
    评估风险等级（基于历史分位法）
    
    风险等级判定规则：
    - MI < 下四分位数(Q25): 高风险 (市场一体化程度低于历史25%水平)
    - MI > 上四分位数(Q75): 低风险 (市场一体化程度高于历史75%水平)
    - Q25 <= MI <= Q75: 中风险 (市场一体化程度处于历史中间水平)
    
    Args:
        mi_value: 市场一体化指数值
        q25: 下四分位数阈值（高风险阈值）
        q75: 上四分位数阈值（低风险阈值）
    
    Returns:
        风险等级: high/medium/low
    """
    # 如果未提供分位数阈值，使用默认配置
    if q25 is None:
        q25 = settings.ALERT_THRESHOLD_HIGH
    if q75 is None:
        q75 = settings.ALERT_THRESHOLD_MEDIUM
    
    if mi_value < q25:
        return "high"
    elif mi_value > q75:
        return "low"
    else:
        return "medium"


def batch_calculate_assessment(
    db: Session,
    year: int,
    lambda_param: float = None,
    save_results: bool = True
) -> list[dict]:
    """
    批量计算指定年份所有省份的市场一体化评估
    
    Args:
        db: 数据库会话
        year: 目标年份
        lambda_param: lambda参数
        save_results: 是否保存结果到数据库
    
    Returns:
        评估结果列表
    """
    lambda_param = lambda_param or settings.DEFAULT_LAMBDA
    
    # 获取省份信息
    provinces = db.query(Province).order_by(Province.id).all()
    if not provinces:
        return []
    
    province_ids = [p.id for p in provinces]
    province_names = [p.name for p in provinces]
    n = len(provinces)
    
    # 计算地理权重矩阵
    geo_weight = build_geo_weight_matrix(provinces)
    
    # 计算经济权重矩阵
    avg_gdp_dict = calculate_avg_gdp_by_province(db)
    avg_gdp_values = [avg_gdp_dict.get(pid, 0.0) for pid in province_ids]
    eco_weight = build_eco_weight_matrix(avg_gdp_values)
    
    # 计算综合权重矩阵
    combined_weight = get_combined_weight_matrix(geo_weight, eco_weight, lambda_param)
    
    # 获取各商品类别的价格指数
    delta_q_matrices = []
    
    for category in settings.COMMODITY_CATEGORIES:
        # 获取当年和前一年的价格指数
        prices_t = []
        prices_t_1 = []
        
        for pid in province_ids:
            # 当年价格
            price_t = db.query(PriceIndex).filter(
                PriceIndex.province_id == pid,
                PriceIndex.year == year,
                PriceIndex.category == category
            ).first()
            
            # 前一年价格
            price_t_1 = db.query(PriceIndex).filter(
                PriceIndex.province_id == pid,
                PriceIndex.year == year - 1,
                PriceIndex.category == category
            ).first()
            
            prices_t.append(price_t.value if price_t else 100.0)
            prices_t_1.append(price_t_1.value if price_t_1 else 100.0)
        
        prices_t = np.array(prices_t)
        prices_t_1 = np.array(prices_t_1)
        
        # 计算该类商品的价格波动矩阵
        delta_q = calculate_price_log_diff(prices_t, prices_t_1)
        delta_q_matrices.append(delta_q)
    
    # 计算相对价格方差
    variance_matrix = calculate_relative_variance(delta_q_matrices)
    
    # 计算市场分割度和一体化指数
    seg_index = calculate_seg_index(combined_weight, variance_matrix)
    mi_index = calculate_mi_index(seg_index)
    
    # 使用当年数据计算分位数阈值（按年份独立预警）
    q25, q75 = calculate_quantile_by_year(db, year, mi_index)
    
    # 构建结果
    results = []
    for i, (pid, pname) in enumerate(zip(province_ids, province_names)):
        risk_level = evaluate_risk_level(mi_index[i], q25, q75)
        
        result = {
            "province_id": pid,
            "province_name": pname,
            "year": year,
            "lambda_param": lambda_param,
            "mi_index": float(mi_index[i]),
            "seg_index": float(seg_index[i]),
            "risk_level": risk_level,
            # 添加额外的字段以匹配前端接口，防止类型错误
            "id": 0,  # 临时ID，表示未保存
            "calculated_at": datetime.utcnow()
        }
        results.append(result)
        
        # 保存到数据库
        if save_results:
            # 删除旧的评估结果
            db.query(AssessmentResult).filter(
                AssessmentResult.province_id == pid,
                AssessmentResult.year == year,
                AssessmentResult.lambda_param == lambda_param
            ).delete()
            
            # 创建新记录
            assessment = AssessmentResult(
                province_id=pid,
                year=year,
                lambda_param=lambda_param,
                mi_index=float(mi_index[i]),
                seg_index=float(seg_index[i]),
                risk_level=risk_level,
                calculated_at=datetime.utcnow()
            )
            db.add(assessment)
    
    if save_results:
        db.commit()
    
    return results


def get_assessment_results(
    db: Session,
    year: int | None = None,
    province_id: int | None = None,
    lambda_param: float | None = None
) -> list[AssessmentResult]:
    """
    获取评估结果
    
    Args:
        db: 数据库会话
        year: 年份过滤
        province_id: 省份过滤
        lambda_param: lambda参数过滤
    
    Returns:
        评估结果列表
    """
    query = db.query(AssessmentResult)
    
    if year:
        query = query.filter(AssessmentResult.year == year)
    if province_id:
        query = query.filter(AssessmentResult.province_id == province_id)
    if lambda_param:
        query = query.filter(AssessmentResult.lambda_param == lambda_param)
    
    return query.order_by(AssessmentResult.year.desc(), AssessmentResult.province_id).all()


def reevaluate_risk_by_year_range(
    db: Session,
    year_start: int,
    year_end: int
) -> dict:
    """
    按时间范围重新评估风险等级
    
    使用指定年份范围内的所有数据计算分位数阈值，并重新评估每个记录的风险等级
    注意：此函数不修改数据库，仅返回重新评估后的结果
    
    Args:
        db: 数据库会话
        year_start: 起始年份（含）
        year_end: 结束年份（含）
    
    Returns:
        包含重新评估结果、分位数阈值和统计信息的字典
    """
    # 获取省份名称映射
    province_names = {p.id: p.name for p in db.query(Province).all()}
    
    # 获取时间范围内的所有评估结果
    results = db.query(AssessmentResult).filter(
        AssessmentResult.year >= year_start,
        AssessmentResult.year <= year_end
    ).order_by(AssessmentResult.year, AssessmentResult.province_id).all()
    
    if not results:
        return {
            "results": [],
            "thresholds": {"q25": None, "q75": None},
            "summary": {
                "year_start": year_start,
                "year_end": year_end,
                "total_count": 0,
                "high_risk_count": 0,
                "medium_risk_count": 0,
                "low_risk_count": 0
            }
        }
    
    # 使用时间范围内的数据计算分位数阈值
    mi_values = np.array([r.mi_index for r in results if r.mi_index is not None])
    q25, q75 = calculate_quantile_from_array(mi_values)
    
    # 重新评估每个记录的风险等级
    reevaluated_results = []
    high_count = 0
    medium_count = 0
    low_count = 0
    
    for r in results:
        new_risk_level = evaluate_risk_level(r.mi_index, q25, q75)
        
        if new_risk_level == "high":
            high_count += 1
        elif new_risk_level == "medium":
            medium_count += 1
        else:
            low_count += 1
        
        reevaluated_results.append({
            "id": r.id,
            "province_id": r.province_id,
            "province_name": province_names.get(r.province_id, "Unknown"),
            "year": r.year,
            "lambda_param": r.lambda_param,
            "mi_index": r.mi_index,
            "seg_index": r.seg_index,
            "original_risk_level": r.risk_level,  # 原始风险等级
            "risk_level": new_risk_level,  # 按时间范围重新评估的风险等级
            "calculated_at": r.calculated_at
        })
    
    return {
        "results": reevaluated_results,
        "thresholds": {
            "q25": q25,
            "q75": q75
        },
        "summary": {
            "year_start": year_start,
            "year_end": year_end,
            "total_count": len(results),
            "high_risk_count": high_count,
            "medium_risk_count": medium_count,
            "low_risk_count": low_count,
            "avg_mi_index": float(np.mean(mi_values)) if len(mi_values) > 0 else 0
        }
    }

