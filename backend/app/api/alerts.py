"""
预警相关API路由
"""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.alert_engine import (
    get_alerts_by_year,
    get_alert_statistics,
    get_trend_analysis
)

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("")
def get_alerts(
    year: int,
    risk_level: str | None = Query(None, description="Filter by risk level: high, medium, low"),
    db: Session = Depends(get_db)
):
    """获取预警列表"""
    risk_levels = [risk_level] if risk_level else None
    alerts = get_alerts_by_year(db, year, risk_levels)
    
    # 统计
    high_count = sum(1 for a in alerts if a["risk_level"] == "high")
    medium_count = sum(1 for a in alerts if a["risk_level"] == "medium")
    
    return {
        "alerts": alerts,
        "total": len(alerts),
        "high_count": high_count,
        "medium_count": medium_count
    }


@router.get("/statistics/{year}")
def get_year_statistics(year: int, db: Session = Depends(get_db)):
    """获取指定年份的预警统计"""
    return get_alert_statistics(db, year)


@router.get("/trend/{province_id}")
def get_province_trend(province_id: int, db: Session = Depends(get_db)):
    """获取省份的MI指数趋势"""
    return get_trend_analysis(db, province_id)


@router.get("/comparison")
def compare_years(
    year1: int,
    year2: int,
    db: Session = Depends(get_db)
):
    """比较两个年份的预警情况"""
    stats1 = get_alert_statistics(db, year1)
    stats2 = get_alert_statistics(db, year2)
    
    # 计算变化
    changes = {
        "high_count_change": stats2.get("high_count", 0) - stats1.get("high_count", 0),
        "medium_count_change": stats2.get("medium_count", 0) - stats1.get("medium_count", 0),
        "avg_mi_change": (stats2.get("avg_mi", 0) or 0) - (stats1.get("avg_mi", 0) or 0)
    }
    
    return {
        "year1": stats1,
        "year2": stats2,
        "changes": changes
    }
