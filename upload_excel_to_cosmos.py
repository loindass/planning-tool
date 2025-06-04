import os
import uuid
import pandas as pd
from dotenv import load_dotenv
from azure.cosmos import CosmosClient, exceptions

# Load environment variables
load_dotenv()

# === CONFIG ===
COSMOS_ENDPOINT = "https://shiftplannng-db.documents.azure.com:443/"
COSMOS_KEY = os.getenv("COSMOS_KEY")
DATABASE_ID = "shiftplanningdb"
CONTAINER_ID = "shiftplanning"
EXCEL_FILE = "tool.xlsm"  # Make sure the file is in the same directory or use a full path

# === SHEETS TO UPLOAD ===
sheet_names = [
    "Instructions",
    "Shift Data",
    "Roster",
    "Assignments",
    "Grocery Heat Map",
    "Head Count"
]

# === CONNECT TO COSMOS DB ===
client = CosmosClient(COSMOS_ENDPOINT, COSMOS_KEY)
db = client.get_database_client(DATABASE_ID)
container = db.get_container_client(CONTAINER_ID)

total_uploaded = 0

# === PROCESS AND UPLOAD EACH SHEET ===
for sheet in sheet_names:
    print(f"\n📄 Processing sheet: {sheet}")

    try:
        df = pd.read_excel(EXCEL_FILE, sheet_name=sheet)
    except Exception as e:
        print(f"⚠️ Could not read '{sheet}': {e}")
        continue

    df = df.dropna(how='all')  # Remove completely empty rows

    if df.empty:
        print(f"Skipped '{sheet}' — no usable data.")
        continue

    df.columns = [str(c).strip().replace(" ", "_") for c in df.columns]
    records = df.to_dict(orient="records")

    print(f"➡️ Found {len(records)} records in '{sheet}'.")

    for i, rec in enumerate(records):
        rec['id'] = str(uuid.uuid4())
        rec['sheetName'] = sheet

        try:
            container.upsert_item(rec)
            total_uploaded += 1
            if i == 0:
                print("✅ Sample record uploaded:", rec)
        except exceptions.CosmosHttpResponseError as e:
            print(f"❌ Failed to upload record from '{sheet}': {e.message}")

print(f"\n🎯 Upload complete. Total records uploaded: {total_uploaded}")

