import os
import sys
import json
import traceback
import gspread
from google.oauth2.service_account import Credentials

# Set UTF-8 encoding for Windows console
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding='utf-8')

CREDENTIALS_FILE = "credentials.json"

def test_connection(sheet_identifier):
    if not os.path.exists(CREDENTIALS_FILE):
        print(f"[ERROR] {CREDENTIALS_FILE} not found in current directory.")
        return False

    scopes = [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive"
    ]

    try:
        print("[INFO] Loading service account credentials...")
        creds = Credentials.from_service_account_file(CREDENTIALS_FILE, scopes=scopes)
        client = gspread.authorize(creds)
        print("[SUCCESS] Service account authorized successfully!")

        print(f"[INFO] Attempting to open Google Sheet: '{sheet_identifier}'...")
        if "/d/" in sheet_identifier:
            key = sheet_identifier.split("/d/")[1].split("/")[0]
        else:
            key = sheet_identifier

        sheet = client.open_by_key(key)
        worksheet = sheet.get_worksheet(0)
        title = sheet.title
        worksheet_title = worksheet.title
        rows = worksheet.get_all_values()

        print(f"\n[SUCCESS] Connected to Google Sheet: '{title}' (Worksheet: '{worksheet_title}')")
        print(f"[INFO] Total Rows Found: {len(rows)}")
        
        if rows:
            print("\nHeader Row:")
            print(" | ".join(rows[0]))
            print("-" * 50)
            print("Sample Data Rows:")
            for idx, r in enumerate(rows[1:6], start=2):
                print(f"Row {idx}: {r}")

        return True
    except Exception as e:
        print(f"\n[ERROR] Exception details: {repr(e)}")
        traceback.print_exc()
        return False

if __name__ == "__main__":
    if len(sys.argv) > 1:
        identifier = sys.argv[1]
    else:
        identifier = input("Enter your Google Sheet Name or Spreadsheet ID/URL: ").strip()

    if identifier:
        test_connection(identifier)
