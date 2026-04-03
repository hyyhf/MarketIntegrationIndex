
import sys
import numpy as np
from sqlalchemy.orm import sessionmaker
from app.database import engine
from app.models.province import Province
from app.models.price_index import PriceIndex
from app.models.gdp import GDP
from app.services.integration_index import (
    calculate_avg_gdp_by_province,
    build_geo_weight_matrix,
    build_eco_weight_matrix,
    get_combined_weight_matrix,
    calculate_price_log_diff,
    calculate_relative_variance,
    calculate_seg_index,
    calculate_mi_index
)
from app.config import settings

def debug_calculation():
    Session = sessionmaker(bind=engine)
    db = Session()
    
    # Redirect stdout to a file for capture nicely
    with open("debug_log_detailed.txt", "w", encoding="utf-8") as log_file:
        def log(msg):
            print(msg)
            log_file.write(msg + "\n")
            
        def log_table_row(col_widths, values):
            # Format values nicely
            row = "".join(str(val).ljust(width) for val, width in zip(values, col_widths))
            log(row)

        # 1. Get Beijing
        beijing = db.query(Province).filter(Province.name.like("%北京%")).first()
        if not beijing:
            log("北京市 not found")
            return
        
        log(f"Target Province: {beijing.name} (ID: {beijing.id})")
        
        # 2. Find a year with data
        # Check PriceIndex for Beijing
        available_year = db.query(PriceIndex.year).filter(PriceIndex.province_id == beijing.id).order_by(PriceIndex.year.desc()).first()
        if not available_year:
            log("No price data for Beijing")
            return
        
        year = available_year[0]
        log(f"Target Year: {year}")
        
        # 3. Get all provinces to match the matrix indices
        provinces = db.query(Province).order_by(Province.id).all()
        province_ids = [p.id for p in provinces]
        province_names = [p.name for p in provinces]
        try:
            beijing_idx = province_ids.index(beijing.id)
        except ValueError:
            log("Beijing ID not in province list")
            return

        n = len(provinces)
        log(f"Total Provinces: {n}")
        
        # 4. Weights
        log("\n" + "="*80)
        log("STEP 1: WEIGHT MATRICES (Beijing Row)")
        log("="*80)
        
        # User requested lambda = 1 (Pure Geo)
        lambda_param = 0.1
        log(f"Lambda Parameter: {lambda_param} (Pure Geographic Weight)")
        
        geo_weight = build_geo_weight_matrix(provinces)
        avg_gdp_dict = calculate_avg_gdp_by_province(db)
        avg_gdp_values = [avg_gdp_dict.get(pid, 0.0) for pid in province_ids]
        eco_weight = build_eco_weight_matrix(avg_gdp_values)
        combined_weight = get_combined_weight_matrix(geo_weight, eco_weight, lambda_param)
        
        log("\n[Weight Breakdown]")
        headers = ["ID", "Province", "Geo Weight", "Eco Weight", "Combined(W_ij)"]
        widths = [5, 15, 15, 15, 15]
        log_table_row(widths, headers)
        log("-" * sum(widths))
        
        for i in range(n):
            if i == beijing_idx:
                pname = province_names[i] + " (Self)"
            else:
                pname = province_names[i]
                
            row_vals = [
                province_ids[i],
                pname,
                f"{geo_weight[beijing_idx][i]:.6f}",
                f"{eco_weight[beijing_idx][i]:.6f}",
                f"{combined_weight[beijing_idx][i]:.6f}"
            ]
            log_table_row(widths, row_vals)
            
        log(f"\nCheck Sums -> Geo: {geo_weight[beijing_idx].sum():.4f}, Eco: {eco_weight[beijing_idx].sum():.4f}, Combined: {combined_weight[beijing_idx].sum():.4f}")

        # 5. Price Differences (Delta Q)
        log("\n" + "="*80)
        log("STEP 2: PRICE DIFFERENCES (Delta Q)")
        log("="*80)
        
        categories = settings.COMMODITY_CATEGORIES
        log(f"Categories ({len(categories)}): {categories}")
        delta_q_matrices = []
        
        # Calculate all Delta Qs first
        for category in categories:
            prices_t = []
            prices_t_1 = []
            for pid in province_ids:
                p_t = db.query(PriceIndex).filter(PriceIndex.province_id==pid, PriceIndex.year==year, PriceIndex.category==category).first()
                p_t_1 = db.query(PriceIndex).filter(PriceIndex.province_id==pid, PriceIndex.year==year-1, PriceIndex.category==category).first()
                
                val_t = p_t.value if p_t else 100.0
                val_t_1 = p_t_1.value if p_t_1 else 100.0
                prices_t.append(val_t)
                prices_t_1.append(val_t_1)
                
            prices_t = np.array(prices_t)
            prices_t_1 = np.array(prices_t_1)
            
            delta_q = calculate_price_log_diff(prices_t, prices_t_1)
            delta_q_matrices.append(delta_q)
            
        log("\n[Delta Q Values: |ln(p_it/p_jt) - ln(p_it-1/p_jt-1)|]")
        
        # Matrix Output Logic
        for i in range(n):
            if i == beijing_idx: continue
            
            p_name = province_names[i]
            dqs = [m[beijing_idx][i] for m in delta_q_matrices]
            
            log(f"\n--- Vs {p_name} ---")
            
            # Print compactly
            for k in range(0, len(categories), 2):
                c1 = categories[k]
                v1 = dqs[k]
                s1 = f"{c1}: {v1:.5f}"
                
                line = s1.ljust(45)
                
                if k+1 < len(categories):
                    c2 = categories[k+1]
                    v2 = dqs[k+1]
                    s2 = f"{c2}: {v2:.5f}"
                    line += f" | {s2}"
                
                log(line)

        # 6. Relative Variance
        log("\n" + "="*80)
        log("STEP 3: RELATIVE VARIANCE (Var_ij) DETAILED BREAKDOWN")
        log("="*80)
        
        variance_matrix = calculate_relative_variance(delta_q_matrices)
        
        # Calculate global means needed for the formula display
        stacked_all = np.stack(delta_q_matrices, axis=0) # (k, n, n)
        # Global mean per category across ALL province pairs (n*n pairs)
        cat_means = stacked_all.mean(axis=(1, 2)) # (k,)
        
        log("[Formula Definition]")
        log("1. Delta_Q_ijk = |ln(P_it/P_jt) - ln(P_it-1/P_jt-1)|")
        log("2. Mean_k      = Mean of Delta_Q for category k across ALL province pairs")
        log("3. q_ijk       = Delta_Q_ijk - Mean_k")
        log("4. Var_ij      = Sum((q_ijk - Mean_over_categories(q_ij))^2) / (K-1)")
        log("   *Note: strictly speaking, we calculate variance of the 'relative price' q_ijk across categories.")
        
        log("\n[Global Means (Mean_k) per Category]")
        for k, cat in enumerate(categories):
            log(f"  k={k+1:02d} {cat.ljust(15)}: {cat_means[k]:.6f}")

        # Detailed Example: Beijing (i) vs Tianjin (j)
        try:
            target_name = "天津市"
            target_idx = next(i for i, name in enumerate(province_names) if target_name in name)
            
            p_name = province_names[target_idx]
            log(f"\n" + "-"*80)
            log(f"DETAILED CALCULATION EXAMPLE: Beijing vs {p_name}")
            log("-"*80)
            
            # Collect values for this pair
            dqs = [m[beijing_idx][target_idx] for m in delta_q_matrices]
            q_ijks = [dq - mean for dq, mean in zip(dqs, cat_means)]
            
            # The variance is defined on the q_ijk vector. 
            # First, find mean of q_ijk for this specific pair over all categories
            mean_q_ij = np.mean(q_ijks)
            
            log(f"Formulas with values:")
            
            headers = ["k", "Category", "Delta_Q_ijk", "Mean_k", "q_ijk (Diff)", "(q_ijk - mean_q_ij)^2"]
            widths = [3, 20, 15, 15, 15, 25]
            log_table_row(widths, headers)
            log("-" * sum(widths))
            
            sum_sq_diff = 0.0
            
            for k in range(len(categories)):
                cat = categories[k]
                dq = dqs[k]
                mean_k = cat_means[k]
                q_ijk = q_ijks[k]
                
                # Variance calculation step: (value - mean)^2
                diff_sq = (q_ijk - mean_q_ij) ** 2
                sum_sq_diff += diff_sq
                
                log_table_row(widths, [
                    k+1,
                    cat,
                    f"{dq:.6f}",
                    f"{mean_k:.6f}",
                    f"{q_ijk:.6f}",
                    f"{diff_sq:.8f}"
                ])
                
            log("-" * sum(widths))
            
            K = len(categories)
            calculated_var_manual = sum_sq_diff / (K - 1)
            matrix_var = variance_matrix[beijing_idx][target_idx]
            
            log(f"\nFinal Calculation for Var(Beijing, {p_name}):")
            log(f"Mean of q_ijk (mean_q_ij) = {mean_q_ij:.8f}")
            log(f"Sum of Squared Diffs      = {sum_sq_diff:.8f}")
            log(f"Degrees of Freedom (K-1)  = {K} - 1 = {K-1}")
            log(f"Variance                  = {sum_sq_diff:.8f} / {K-1}")
            log(f"                          = {calculated_var_manual:.10f}")
            log(f"Values in Matrix          = {matrix_var:.10f}")
            
            if abs(calculated_var_manual - matrix_var) < 1e-9:
                 log(">> VERIFICATION SUCCESSFUL: Manual calculation matches matrix value.")
            else:
                 log(f">> VERIFICATION FAILED: Diff = {abs(calculated_var_manual - matrix_var)}")

        except StopIteration:
            log(f"Could not find {target_name} for detailed example")

        
        log("\n[Variance & Segmentation Contribution Table]")
        headers = ["Province", "Combined Weight(W)", "Relative Variance(V)", "Contribution (W*V)"]
        widths = [20, 20, 25, 25]
        log_table_row(widths, headers)
        log("-" * sum(widths))
        
        total_seg = 0.0
        
        for i in range(n):
            weight = combined_weight[beijing_idx][i]
            var_val = variance_matrix[beijing_idx][i]
            contribution = weight * var_val
            total_seg += contribution
            
            pname = province_names[i] if i != beijing_idx else province_names[i] + "(Self)"
            
            log_table_row(widths, [
                pname,
                f"{weight:.6f}",
                f"{var_val:.8f}",
                f"{contribution:.10f}"
            ])
            
        # 7. Final Results
        log("\n" + "="*80)
        log("STEP 4: FINAL INDEX")
        log("="*80)
        
        log(f"Total Segmentation Index (Seg = Sum(W*Var)): {total_seg:.10f}")
        
        mi_index = 0.0
        if total_seg != 0:
            mi_index = 1.0 / total_seg
        else:
            mi_index = float('inf')
            
        log(f"Market Integration Index (MI = 1/Seg):      {mi_index:.4f}")
        
        # Global means reference
        stacked_all = np.stack(delta_q_matrices, axis=0) # (k, n, n)
        cat_means = stacked_all.mean(axis=(1, 2)) # (k,)
        
        log("\n[Reference: Global Mean Delta Q per Category]")
        log(f"Used for relative variance calculation.")
        for k, cat in enumerate(categories):
            log(f"  {cat}: {cat_means[k]:.5f}")

if __name__ == "__main__":
    debug_calculation()
