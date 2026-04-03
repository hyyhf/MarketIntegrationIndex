"""
数据管理API路由
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.database import get_db
from app.models.province import Province
from app.models.price_index import PriceIndex
from app.models.gdp import GDP
from app.models.assessment import AssessmentResult, SystemConfig
from app.services.data_import import import_all_data

router = APIRouter(prefix="/data", tags=["data"])


@router.get("/price-indices")
def get_price_indices(
    province_id: int | None = None,
    category: str | None = None,
    year: int | None = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=10000),
    db: Session = Depends(get_db)
):
    """获取价格指数数据"""
    query = db.query(PriceIndex, Province.name).join(
        Province, PriceIndex.province_id == Province.id
    )
    
    if province_id:
        query = query.filter(PriceIndex.province_id == province_id)
    if category:
        query = query.filter(PriceIndex.category == category)
    if year:
        query = query.filter(PriceIndex.year == year)
    
    total = query.count()
    
    query = query.order_by(PriceIndex.year.desc(), PriceIndex.province_id)
    query = query.offset((page - 1) * page_size).limit(page_size)
    
    results = query.all()
    
    return {
        "data": [{
            "id": pi.id,
            "province_id": pi.province_id,
            "province_name": pname,
            "year": pi.year,
            "category": pi.category,
            "value": pi.value
        } for pi, pname in results],
        "total": total,
        "page": page,
        "page_size": page_size
    }


@router.get("/price-indices/categories")
def get_categories(db: Session = Depends(get_db)):
    """获取所有商品类别"""
    categories = db.query(PriceIndex.category).distinct().order_by(PriceIndex.category).all()
    return [c[0] for c in categories]


@router.get("/gdp")
def get_gdp_data(
    province_id: int | None = None,
    year: int | None = None,
    db: Session = Depends(get_db)
):
    """获取GDP数据"""
    query = db.query(GDP, Province.name).join(
        Province, GDP.province_id == Province.id
    )
    
    if province_id:
        query = query.filter(GDP.province_id == province_id)
    if year:
        query = query.filter(GDP.year == year)
    
    query = query.order_by(GDP.year.desc(), GDP.province_id)
    results = query.all()
    
    return [{
        "id": gdp.id,
        "province_id": gdp.province_id,
        "province_name": pname,
        "year": gdp.year,
        "value": gdp.value
    } for gdp, pname in results]


@router.get("/statistics")
def get_data_statistics(db: Session = Depends(get_db)):
    """获取数据统计信息"""
    province_count = db.query(Province).count()
    price_index_count = db.query(PriceIndex).count()
    gdp_count = db.query(GDP).count()
    
    # 年份范围
    price_year_range = db.query(
        func.min(PriceIndex.year),
        func.max(PriceIndex.year)
    ).first()
    
    gdp_year_range = db.query(
        func.min(GDP.year),
        func.max(GDP.year)
    ).first()
    
    # 类别数量
    category_count = db.query(PriceIndex.category).distinct().count()
    
    return {
        "province_count": province_count,
        "price_index_count": price_index_count,
        "gdp_count": gdp_count,
        "category_count": category_count,
        "price_year_range": {
            "min": price_year_range[0] if price_year_range else None,
            "max": price_year_range[1] if price_year_range else None
        },
        "gdp_year_range": {
            "min": gdp_year_range[0] if gdp_year_range else None,
            "max": gdp_year_range[1] if gdp_year_range else None
        }
    }


@router.post("/import")
def import_data(db: Session = Depends(get_db)):
    """导入原始数据"""
    try:
        results = import_all_data(db)
        return {
            "success": True,
            "message": "Data imported successfully",
            "details": results
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/clear")
def clear_all_data(db: Session = Depends(get_db)):
    """清空所有数据"""
    try:
        # 按照外键依赖顺序删除
        assessment_count = db.query(AssessmentResult).delete()
        price_index_count = db.query(PriceIndex).delete()
        gdp_count = db.query(GDP).delete()
        province_count = db.query(Province).delete()
        config_count = db.query(SystemConfig).delete()
        
        db.commit()
        
        return {
            "success": True,
            "message": "All data cleared successfully",
            "details": {
                "assessments": assessment_count,
                "price_indices": price_index_count,
                "gdp": gdp_count,
                "provinces": province_count,
                "configs": config_count
            }
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/pivot/price-indices")
def get_price_indices_pivot(
    category: str,
    db: Session = Depends(get_db)
):
    """获取价格指数透视表格式（年份为行，省份为列）"""
    # 获取所有省份
    provinces = db.query(Province).order_by(Province.id).all()
    province_names = [p.name for p in provinces]
    
    # 获取所有年份
    years = db.query(PriceIndex.year).filter(
        PriceIndex.category == category
    ).distinct().order_by(PriceIndex.year).all()
    years = [y[0] for y in years]
    
    # 获取数据
    data = db.query(PriceIndex).filter(
        PriceIndex.category == category
    ).all()
    
    # 构建透视表
    pivot = {}
    for d in data:
        province = db.query(Province).filter(Province.id == d.province_id).first()
        if province:
            if d.year not in pivot:
                pivot[d.year] = {}
            pivot[d.year][province.name] = d.value
    
    # 转换为列表格式
    rows = []
    for year in years:
        row = {"year": year}
        for pname in province_names:
            row[pname] = pivot.get(year, {}).get(pname, None)
        rows.append(row)
    
    return {
        "columns": ["year"] + province_names,
        "rows": rows
    }
