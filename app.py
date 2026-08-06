import os
import json
from datetime import datetime
from flask import Flask, render_template, jsonify, request
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

SPREADSHEET_ID_OR_NAME = os.getenv("SPREADSHEET_NAME_OR_ID", "")
CREDENTIALS_FILE = os.getenv("GOOGLE_CREDENTIALS_FILE", "credentials.json")
CREDENTIALS_JSON = os.getenv("GOOGLE_CREDENTIALS_JSON", "")

def get_gspread_client():
    """Initializes gspread client using env JSON string or local credentials file."""
    import gspread
    from google.oauth2.service_account import Credentials

    scopes = [
        "https://www.googleapis.com/auth/spreadsheets",
        "https://www.googleapis.com/auth/drive"
    ]

    if CREDENTIALS_JSON:
        creds_dict = json.loads(CREDENTIALS_JSON)
        creds = Credentials.from_service_account_info(creds_dict, scopes=scopes)
        return gspread.authorize(creds)
    elif os.path.exists(CREDENTIALS_FILE):
        creds = Credentials.from_service_account_file(CREDENTIALS_FILE, scopes=scopes)
        return gspread.authorize(creds)
    
    return None

def get_worksheet():
    """Fetches target worksheet, initializing payment tracking columns if needed."""
    client = get_gspread_client()
    if not client:
        return None, "Google Credentials not configured."
    
    if not SPREADSHEET_ID_OR_NAME:
        return None, "SPREADSHEET_NAME_OR_ID not configured in environment."

    try:
        if "/d/" in SPREADSHEET_ID_OR_NAME or len(SPREADSHEET_ID_OR_NAME) > 30:
            key = SPREADSHEET_ID_OR_NAME.split("/d/")[1].split("/")[0] if "/d/" in SPREADSHEET_ID_OR_NAME else SPREADSHEET_ID_OR_NAME
            sheet = client.open_by_key(key)
        else:
            sheet = client.open(SPREADSHEET_ID_OR_NAME)

        worksheet = sheet.get_worksheet(0)
        
        # Ensure status columns exist in header
        headers = worksheet.row_values(1)
        required_cols = ["Payment Status", "Paid Amount", "Payment Date", "Payment Method", "Notes"]
        
        updated_headers = False
        for col in required_cols:
            if col not in headers:
                headers.append(col)
                updated_headers = True

        if updated_headers:
            worksheet.update(values=[headers], range_name='1:1')

        return worksheet, None
    except Exception as e:
        return None, str(e)

# Fallback Mock Data
MOCK_STUDENTS = [
    {
        "row_index": 2,
        "Timestamp": "2026-08-01 10:15:00",
        "Name": "Kasun Rajashinghe",
        "Email": "kasun@example.com",
        "Phone": "0743224118",
        "Course": "Grade 6 | Maths",
        "SMS_Opted": True,
        "SMS_Text": "අවශ්‍යයි",
        "Payable_Amount": 400,
        "Payment Status": "Unpaid",
        "Paid Amount": "0",
        "Payment Date": "",
        "Payment Method": "",
        "Notes": ""
    }
]

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/config")
def get_config():
    client = None
    err = None
    try:
        client = get_gspread_client()
    except Exception as e:
        err = str(e)
        
    is_configured = client is not None and bool(SPREADSHEET_ID_OR_NAME)
    return jsonify({
        "configured": is_configured,
        "spreadsheet_id": SPREADSHEET_ID_OR_NAME,
        "error": err
    })

@app.route("/api/students", methods=["GET"])
def list_students():
    worksheet, error = get_worksheet()
    
    if error or not worksheet:
        return jsonify({
            "success": True,
            "demo_mode": True,
            "error_info": error,
            "students": MOCK_STUDENTS
        })

    try:
        records = worksheet.get_all_records()
        students = []

        for idx, record in enumerate(records, start=2): # Row 1 is header
            first_name = ""
            last_name = ""
            full_name = ""
            email = ""
            phone = ""
            course = ""
            sms_text = ""
            sms_opted = False

            for key, val in record.items():
                k_lower = str(key).lower()
                val_str = str(val).strip()

                if "first name" in k_lower or "මුල් නම" in k_lower:
                    first_name = val_str
                elif "last name" in k_lower or "වාසගම" in k_lower:
                    last_name = val_str
                elif "name" in k_lower or "නම" in k_lower:
                    if not full_name: full_name = val_str
                
                if "email" in k_lower or "ඊමේල්" in k_lower:
                    if not email: email = val_str
                
                if "phone" in k_lower or "දුරකථන" in k_lower or "mobile" in k_lower:
                    if not phone and "guardian" not in k_lower and "භාරකරු" not in k_lower:
                        phone = val_str

                if "grade" in k_lower or "subject" in k_lower or "විෂය" in k_lower or "ග්‍රේණිය" in k_lower or "class" in k_lower or "course" in k_lower:
                    if course:
                        course += f" | {val_str}"
                    else:
                        course = val_str

                if "sms" in k_lower or "දැනුම්දීම්" in k_lower:
                    sms_text = val_str

            # Determine SMS status (Default True if contains 'අවශ්‍ය' or 'yes' or '1' or 'true' or not explicitly 'නැත' / 'no')
            if sms_text:
                if any(x in sms_text.lower() for x in ["නැත", "no", "false", "0"]):
                    sms_opted = False
                else:
                    sms_opted = True
            else:
                sms_opted = False

            # Construct clean name
            if first_name or last_name:
                name = f"{first_name} {last_name}".strip()
            elif full_name:
                name = full_name
            else:
                name = f"Student #{idx}"

            # Calculate Fee Breakdown: ID Card = 150, SMS = 250
            id_card_charge = 150
            sms_charge = 250 if sms_opted else 0
            payable_amount = id_card_charge + sms_charge

            student = {
                "row_index": idx,
                "Name": name,
                "Email": email,
                "Phone": phone,
                "Course": course or "Standard Course",
                "Timestamp": str(record.get("Timestamp", "")),
                "SMS_Opted": sms_opted,
                "SMS_Text": sms_text or ("අවශ්‍යයි" if sms_opted else "නැත"),
                "ID_Card_Charge": id_card_charge,
                "SMS_Charge": sms_charge,
                "Payable_Amount": payable_amount,
                "Payment Status": str(record.get("Payment Status", "Unpaid") or "Unpaid"),
                "Paid Amount": str(record.get("Paid Amount", "0")),
                "Payment Date": str(record.get("Payment Date", "")),
                "Payment Method": str(record.get("Payment Method", "")),
                "Notes": str(record.get("Notes", ""))
            }
            students.append(student)

        return jsonify({
            "success": True,
            "demo_mode": False,
            "students": students
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

@app.route("/api/payment", methods=["POST"])
def update_payment():
    data = request.json or {}
    row_index = data.get("row_index")
    status = data.get("status", "Paid")
    amount = data.get("amount", "0")
    method = data.get("method", "Cash")
    notes = data.get("notes", "")
    sms_opted = data.get("sms_opted", True)

    if not row_index:
        return jsonify({"success": False, "error": "Missing row_index"}), 400

    worksheet, error = get_worksheet()
    payment_date = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    if error or not worksheet:
        return jsonify({"success": False, "error": f"Worksheet error: {error}"}), 400

    try:
        headers = worksheet.row_values(1)
        row_num = int(row_index)

        # Standard Columns
        col_status = headers.index("Payment Status") + 1 if "Payment Status" in headers else None
        col_amount = headers.index("Paid Amount") + 1 if "Paid Amount" in headers else None
        col_date = headers.index("Payment Date") + 1 if "Payment Date" in headers else None
        col_method = headers.index("Payment Method") + 1 if "Payment Method" in headers else None
        col_notes = headers.index("Notes") + 1 if "Notes" in headers else None

        # SMS Column
        col_sms = None
        for i, h in enumerate(headers, start=1):
            h_lower = str(h).lower()
            if "sms" in h_lower or "දැනුම්දීම්" in h_lower:
                col_sms = i
                break

        # Update SMS status column if found
        sms_value_to_write = "අවශ්‍යයි" if sms_opted else "නැත"
        if col_sms:
            worksheet.update_cell(row_num, col_sms, sms_value_to_write)

        if col_status:
            worksheet.update_cell(row_num, col_status, status)
        if col_amount:
            worksheet.update_cell(row_num, col_amount, str(amount))
        if col_date:
            worksheet.update_cell(row_num, col_date, payment_date)
        if col_method:
            worksheet.update_cell(row_num, col_method, str(method))
        if col_notes:
            worksheet.update_cell(row_num, col_notes, str(notes))

        return jsonify({
            "success": True,
            "demo_mode": False,
            "message": f"Payment & SMS preference successfully updated in Google Sheet for row {row_num}!",
            "updated": {
                "row_index": row_num,
                "SMS_Opted": sms_opted,
                "Payment Status": status,
                "Paid Amount": str(amount),
                "Payment Date": payment_date,
                "Payment Method": method,
                "Notes": notes
            }
        })
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"[INFO] ClassPass Payment Hub running on http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=True)
