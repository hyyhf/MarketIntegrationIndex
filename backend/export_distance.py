import sys
import os
import pandas as pd

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.database import SessionLocal
from app.models.province import Province
from app.models.price_index import PriceIndex  # Import to register relationship
from app.models.gdp import GDP                # Import to register relationship
from app.models.assessment import AssessmentResult # Import to register relationship
from app.services.geo_weight import calculate_spherical_distance

def main():
    db = SessionLocal()
    provinces = db.query(Province).all()
    
    # 获取北上广的省份对象
    beijing = next((p for p in provinces if p.name == "北京市"), None)
    shanghai = next((p for p in provinces if p.name == "上海市"), None)
    guangdong = next((p for p in provinces if p.name == "广东省"), None)
    
    if not beijing or not shanghai or not guangdong:
        print("Could not find one of the core provinces (北京市, 上海市, 广东省).")
        db.close()
        return
        
    data = []
    
    for p in provinces:
        dist_bj = calculate_spherical_distance(p.latitude, p.longitude, beijing.latitude, beijing.longitude)
        dist_sh = calculate_spherical_distance(p.latitude, p.longitude, shanghai.latitude, shanghai.longitude)
        dist_gd = calculate_spherical_distance(p.latitude, p.longitude, guangdong.latitude, guangdong.longitude)
        
        avg_dist = (dist_bj + dist_sh + dist_gd) / 3.0
        
        data.append({
            "province_name": p.name,
            "dist_to_beijing": dist_bj,
            "dist_to_shanghai": dist_sh,
            "dist_to_guangdong": dist_gd,
            "avg_dist_to_cores": avg_dist
        })
        
    df = pd.DataFrame(data)
    filepath = os.path.join(os.path.dirname(os.path.abspath(__file__)), "distance_to_core_regions.csv")
    df.to_csv(filepath, index=False, encoding='utf-8-sig')
    print(f"Distance data exported to {filepath}")
    
    db.close()

if __name__ == "__main__":
    main()
