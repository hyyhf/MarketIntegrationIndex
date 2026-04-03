import sys
import os

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

import pandas as pd
from app.database import SessionLocal
from app.services.integration_index import batch_calculate_assessment

def main():
    db = SessionLocal()
    years = range(2011, 2025)
    lambdas = {1.0: '1', 0.5: '0.5', 0.0: '0'}

    for l_val, l_name in lambdas.items():
        prov_data = {}
        for y in years:
            print(f"Calculating for year {y}, lambda {l_val}...")
            results = batch_calculate_assessment(db, y, l_val, save_results=False)
            for r in results:
                pname = r['province_name']
                if pname not in prov_data:
                    prov_data[pname] = {}
                prov_data[pname][y] = r['mi_index']
        
        if not prov_data:
            print(f"No data for lambda {l_val}")
            continue

        # Convert to DataFrame
        df_data = []
        for pname, y_data in prov_data.items():
            row = {'province_name': pname}
            row.update(y_data)
            df_data.append(row)
        
        df = pd.DataFrame(df_data)
        
        # Ensure correct column order
        cols = ['province_name'] + list(map(int, years))
        # only keep columns that are in df
        cols = [c for c in cols if c in df.columns]
        df = df[cols]
        
        filename = f"MI_lambda_{l_name}.csv"
        filepath = os.path.join(os.path.dirname(os.path.abspath(__file__)), filename)
        df.to_csv(filepath, index=False, encoding='utf-8-sig')
        print(f"Saved {filepath}")

    db.close()

if __name__ == '__main__':
    main()
