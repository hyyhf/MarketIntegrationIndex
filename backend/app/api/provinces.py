"""
省份相关API路由
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.province import Province
from app.models.assessment import AssessmentResult
from app.models.gdp import GDP
from app.schemas.province import ProvinceResponse, ProvinceDetail
from sqlalchemy import func

router = APIRouter(prefix="/provinces", tags=["provinces"])


@router.get("", response_model=list[ProvinceResponse])
def get_provinces(db: Session = Depends(get_db)):
    """获取所有省份列表"""
    provinces = db.query(Province).order_by(Province.id).all()
    return provinces


@router.get("/{province_id}", response_model=ProvinceDetail)
def get_province_detail(province_id: int, db: Session = Depends(get_db)):
    """获取省份详情"""
    province = db.query(Province).filter(Province.id == province_id).first()
    
    if not province:
        raise HTTPException(status_code=404, detail="Province not found")
    
    # 计算平均GDP
    avg_gdp = db.query(func.avg(GDP.value)).filter(
        GDP.province_id == province_id
    ).scalar()
    
    # 获取最新的MI指数
    latest_assessment = db.query(AssessmentResult).filter(
        AssessmentResult.province_id == province_id
    ).order_by(AssessmentResult.year.desc()).first()
    
    return ProvinceDetail(
        id=province.id,
        name=province.name,
        code=province.code,
        longitude=province.longitude,
        latitude=province.latitude,
        avg_gdp=avg_gdp,
        latest_mi=latest_assessment.mi_index if latest_assessment else None,
        risk_level=latest_assessment.risk_level if latest_assessment else None
    )


@router.get("/{province_id}/assessments")
def get_province_assessments(province_id: int, db: Session = Depends(get_db)):
    """获取省份历年评估结果"""
    assessments = db.query(AssessmentResult).filter(
        AssessmentResult.province_id == province_id
    ).order_by(AssessmentResult.year).all()
    
    return [{
        "year": a.year,
        "mi_index": a.mi_index,
        "seg_index": a.seg_index,
        "risk_level": a.risk_level,
        "lambda_param": a.lambda_param
    } for a in assessments]
