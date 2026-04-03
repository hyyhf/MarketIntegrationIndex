"""
评估相关API路由
"""
import time
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.province import Province
from app.models.assessment import AssessmentResult
from app.models.price_index import PriceIndex
from app.schemas.assessment import (
    AssessmentRequest,
    AssessmentResultResponse,
    AssessmentSummary,
    AssessmentListResponse,
    CalculateResponse,
    MatrixResponse
)
from app.services.integration_index import (
    batch_calculate_assessment, 
    get_assessment_results,
    reevaluate_risk_by_year_range
)
from app.services.geo_weight import get_geo_weight_matrix_from_db
from app.services.eco_weight import get_eco_weight_matrix_from_db

router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.get("")
def get_assessments(
    year: int | None = None,
    province_id: int | None = None,
    lambda_param: float | None = None,
    db: Session = Depends(get_db)
):
    """获取评估结果列表"""
    results = get_assessment_results(db, year, province_id, lambda_param)
    
    # 获取省份名称映射
    province_names = {p.id: p.name for p in db.query(Province).all()}
    
    return [{
        "id": r.id,
        "province_id": r.province_id,
        "province_name": province_names.get(r.province_id, "Unknown"),
        "year": r.year,
        "lambda_param": r.lambda_param,
        "mi_index": r.mi_index,
        "seg_index": r.seg_index,
        "risk_level": r.risk_level,
        "calculated_at": r.calculated_at
    } for r in results]


@router.get("/year/{year}")
def get_assessments_by_year(year: int, db: Session = Depends(get_db)):
    """获取指定年份的评估结果和汇总统计"""
    results = get_assessment_results(db, year=year)
    
    if not results:
        raise HTTPException(status_code=404, detail="No assessment results for this year")
    
    province_names = {p.id: p.name for p in db.query(Province).all()}
    
    # 计算汇总统计
    high_count = sum(1 for r in results if r.risk_level == "high")
    medium_count = sum(1 for r in results if r.risk_level == "medium")
    low_count = sum(1 for r in results if r.risk_level == "low")
    avg_mi = sum(r.mi_index for r in results) / len(results)
    
    return {
        "results": [{
            "id": r.id,
            "province_id": r.province_id,
            "province_name": province_names.get(r.province_id, "Unknown"),
            "year": r.year,
            "lambda_param": r.lambda_param,
            "mi_index": r.mi_index,
            "seg_index": r.seg_index,
            "risk_level": r.risk_level,
            "calculated_at": r.calculated_at
        } for r in results],
        "summary": {
            "year": year,
            "total_provinces": len(results),
            "avg_mi_index": avg_mi,
            "high_risk_count": high_count,
            "medium_risk_count": medium_count,
            "low_risk_count": low_count
        }
    }


@router.post("/calculate", response_model=CalculateResponse)
def calculate_assessments(
    request: AssessmentRequest,
    db: Session = Depends(get_db)
):
    """触发评估计算"""
    start_time = time.time()
    
    # 如果未指定年份，获取可用年份范围
    if request.year:
        years = [request.year]
    else:
        # 获取价格指数数据中的年份范围
        year_range = db.query(
            func.min(PriceIndex.year),
            func.max(PriceIndex.year)
        ).first()
        
        if year_range[0] and year_range[1]:
            years = list(range(year_range[0] + 1, year_range[1] + 1))  # 从第2年开始（需要前一年数据）
        else:
            return CalculateResponse(
                success=False,
                message="No price index data available",
                calculated_count=0,
                time_elapsed=0
            )
    
    total_count = 0
    for year in years:
        results = batch_calculate_assessment(
            db,
            year=year,
            lambda_param=request.lambda_param,
            save_results=True
        )
        total_count += len(results)
    
    elapsed_time = time.time() - start_time
    
    return CalculateResponse(
        success=True,
        message=f"Calculated assessments for {len(years)} year(s)",
        calculated_count=total_count,
        time_elapsed=elapsed_time
    )


@router.post("/calculate-preview")
def calculate_preview(
    request: AssessmentRequest,
    db: Session = Depends(get_db)
):
    """
    实时预览评估计算结果（不保存到数据库）
    
    用于前端实时调整 lambda 参数时预览计算结果
    """
    start_time = time.time()
    
    # 如果未指定年份，获取可用年份范围
    if request.year:
        years = [request.year]
    else:
        # 获取价格指数数据中的年份范围
        year_range = db.query(
            func.min(PriceIndex.year),
            func.max(PriceIndex.year)
        ).first()
        
        if year_range[0] and year_range[1]:
            years = list(range(year_range[0] + 1, year_range[1] + 1))
        else:
            return {
                "success": False,
                "message": "No price index data available",
                "results": [],
                "time_elapsed": 0
            }
    
    # 获取省份名称映射
    province_names = {p.id: p.name for p in db.query(Province).all()}
    
    all_results = []
    for year in years:
        # 调用计算函数，但不保存结果
        results = batch_calculate_assessment(
            db,
            year=year,
            lambda_param=request.lambda_param,
            save_results=False  # 不保存到数据库
        )
        
        # 添加省份名称
        for r in results:
            r["province_name"] = province_names.get(r["province_id"], "Unknown")
        
        all_results.extend(results)
    
    elapsed_time = time.time() - start_time
    
    return {
        "success": True,
        "message": f"Preview calculated for {len(years)} year(s)",
        "results": all_results,
        "time_elapsed": elapsed_time,
        "lambda_param": request.lambda_param
    }


@router.get("/available-years")
def get_available_years(db: Session = Depends(get_db)):
    """获取可用的年份列表"""
    # 从价格指数获取
    price_years = db.query(PriceIndex.year).distinct().order_by(PriceIndex.year).all()
    
    # 从评估结果获取
    assessment_years = db.query(AssessmentResult.year).distinct().order_by(AssessmentResult.year).all()
    
    return {
        "available_years": [y[0] for y in price_years],
        "calculated_years": [y[0] for y in assessment_years]
    }


@router.get("/matrix/geo", response_model=MatrixResponse)
def get_geo_weight_matrix(db: Session = Depends(get_db)):
    """获取地理权重矩阵"""
    province_names, matrix = get_geo_weight_matrix_from_db(db)
    
    return MatrixResponse(
        provinces=province_names,
        matrix=matrix.tolist(),
        matrix_type="geo"
    )


@router.get("/matrix/eco")
def get_eco_weight_matrix(
    year_start: int | None = None,
    year_end: int | None = None,
    db: Session = Depends(get_db)
):
    """获取经济权重矩阵"""
    province_names, matrix = get_eco_weight_matrix_from_db(db, year_start, year_end)
    
    return {
        "provinces": province_names,
        "matrix": matrix.tolist(),
        "matrix_type": "eco"
    }


@router.get("/year-range")
def get_assessments_by_year_range(
    year_start: int = Query(..., description="起始年份（含）"),
    year_end: int = Query(..., description="结束年份（含）"),
    db: Session = Depends(get_db)
):
    """
    按时间范围获取评估结果并重新计算风险等级
    
    使用指定年份范围内的所有数据计算分位数阈值（25%和75%分位数），
    并基于这个统一的阈值重新评估每个记录的风险等级。
    
    这允许用户动态选择研究范围，查看在该范围内的相对风险情况。
    """
    if year_start > year_end:
        raise HTTPException(
            status_code=400, 
            detail="起始年份不能大于结束年份"
        )
    
    result = reevaluate_risk_by_year_range(db, year_start, year_end)
    
    if not result["results"]:
        raise HTTPException(
            status_code=404, 
            detail=f"在 {year_start}-{year_end} 年份范围内没有找到评估数据"
        )
    
    return result

