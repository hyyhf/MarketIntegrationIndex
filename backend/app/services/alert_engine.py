"""
风险预警引擎模块
"""
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.config import settings
from app.models.province import Province
from app.models.assessment import AssessmentResult


def get_alerts_by_year(
    db: Session, 
    year: int,
    risk_levels: list[str] | None = None
) -> list[dict]:
    """
    获取指定年份的预警列表
    
    Args:
        db: 数据库会话
        year: 年份
        risk_levels: 风险等级过滤（可选）
    
    Returns:
        预警列表
    """
    query = db.query(AssessmentResult, Province.name).join(
        Province, AssessmentResult.province_id == Province.id
    ).filter(AssessmentResult.year == year)
    
    if risk_levels:
        query = query.filter(AssessmentResult.risk_level.in_(risk_levels))
    
    # 按风险等级排序（高风险在前）
    query = query.order_by(
        AssessmentResult.mi_index.asc()
    )
    
    results = query.all()
    
    alerts = []
    for assessment, province_name in results:
        alerts.append({
            "province_id": assessment.province_id,
            "province_name": province_name,
            "year": assessment.year,
            "mi_index": assessment.mi_index,
            "seg_index": assessment.seg_index,
            "risk_level": assessment.risk_level,
            "calculated_at": assessment.calculated_at
        })
    
    return alerts


def get_alert_statistics(db: Session, year: int) -> dict:
    """
    获取指定年份的预警统计
    
    Args:
        db: 数据库会话
        year: 年份
    
    Returns:
        统计信息
    """
    # 按风险等级分组统计
    stats = db.query(
        AssessmentResult.risk_level,
        func.count(AssessmentResult.id).label("count"),
        func.avg(AssessmentResult.mi_index).label("avg_mi")
    ).filter(
        AssessmentResult.year == year
    ).group_by(AssessmentResult.risk_level).all()
    
    stats_dict = {s.risk_level: {"count": s.count, "avg_mi": s.avg_mi} for s in stats}
    
    # 获取各风险等级的省份名称
    high_risk = db.query(Province.name).join(
        AssessmentResult, Province.id == AssessmentResult.province_id
    ).filter(
        AssessmentResult.year == year,
        AssessmentResult.risk_level == "high"
    ).all()
    
    medium_risk = db.query(Province.name).join(
        AssessmentResult, Province.id == AssessmentResult.province_id
    ).filter(
        AssessmentResult.year == year,
        AssessmentResult.risk_level == "medium"
    ).all()
    
    low_risk = db.query(Province.name).join(
        AssessmentResult, Province.id == AssessmentResult.province_id
    ).filter(
        AssessmentResult.year == year,
        AssessmentResult.risk_level == "low"
    ).all()
    
    # 整体统计
    overall = db.query(
        func.avg(AssessmentResult.mi_index).label("avg"),
        func.min(AssessmentResult.mi_index).label("min"),
        func.max(AssessmentResult.mi_index).label("max")
    ).filter(AssessmentResult.year == year).first()
    
    return {
        "year": year,
        "high_risk_provinces": [p.name for p in high_risk],
        "medium_risk_provinces": [p.name for p in medium_risk],
        "low_risk_provinces": [p.name for p in low_risk],
        "high_count": stats_dict.get("high", {}).get("count", 0),
        "medium_count": stats_dict.get("medium", {}).get("count", 0),
        "low_count": stats_dict.get("low", {}).get("count", 0),
        "avg_mi": overall.avg if overall else 0,
        "min_mi": overall.min if overall else 0,
        "max_mi": overall.max if overall else 0
    }


def get_trend_analysis(db: Session, province_id: int) -> list[dict]:
    """
    获取省份的MI指数趋势分析
    
    Args:
        db: 数据库会话
        province_id: 省份ID
    
    Returns:
        趋势数据列表
    """
    results = db.query(AssessmentResult).filter(
        AssessmentResult.province_id == province_id
    ).order_by(AssessmentResult.year).all()
    
    trend = []
    prev_mi = None
    
    for r in results:
        if prev_mi is not None:
            if r.mi_index > prev_mi * 1.05:
                trend_direction = "up"
            elif r.mi_index < prev_mi * 0.95:
                trend_direction = "down"
            else:
                trend_direction = "stable"
        else:
            trend_direction = "stable"
        
        trend.append({
            "year": r.year,
            "mi_index": r.mi_index,
            "seg_index": r.seg_index,
            "risk_level": r.risk_level,
            "trend": trend_direction
        })
        
        prev_mi = r.mi_index
    
    return trend
