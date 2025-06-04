
import pandas as pd
import uuid
from azure.cosmos import CosmosClient, exceptions

# === CONFIG ===
COSMOS_ENDPOINT = "https://shiftplannng-db.documents.azure.com:443/"
COSMOS_KEY = "pFkieSXquxWKXjQDNCMT4xc0521E1Be6z3IaTqSeuKIZrnFnUV5FkdtBZtK7Dj56LCFZ0J1mnfZkACDb53wMfA=="
DATABASE_ID = "shiftplanningdb"
CONTAINER_ID = "shiftplanning"
EXCEL_FILE = "tool.xlsm"

# === SHEETS TO UPLOAD ===
sheet_names = [
    "Instructions", 
    "Shift Data", 
    "Roster", 
    "Assignments", 
    "Grocery Heat Map", 
    "Head Count"
]

# === COSMOS CONNECTION ===
client = CosmosClient(COSMOS_ENDPOINT, COSMOS_KEY)
db = client.get_database_client(DATABASE_ID)
container = db.get_container_client(CONTAINER_ID)

total_uploaded = 0

# === PROCESS AND UPLOAD ===
for sheet in sheet_names:
    print(f"\nProcessing sheet: {sheet}")
    df = pd.read_excel(EXCEL_FILE, sheet_name=sheet)
    df = df.dropna(how='all')

    if df.empty:
        print(f"Sheet '{sheet}' is empty after cleanup. Skipping.")
        continue

    df.columns = [str(c).strip().replace(" ", "_") for c in df.columns]
    records = df.to_dict(orient="records")

    print(f"Found {len(records)} records to upload from '{sheet}'.")

    for i, rec in enumerate(records):
        rec['id'] = str(uuid.uuid4())
        rec['sheetName'] = sheet

        try:
            container.upsert_item(rec)
            total_uploaded += 1
            if i == 0:
                print("Sample record inserted:", rec)
        except exceptions.CosmosHttpResponseError as e:
            print(f"Error uploading record in '{sheet}': {e.message}")

print(f"\nUpload finished. Total records uploaded: {total_uploaded}")
