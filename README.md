# 🎓 Google Form & Sheets Student Payment Manager (Python Web App)

A lightweight, high-performance Python web application that uses a **Google Form Responses Sheet** as its live database. 

It allows administrators to:
1. **Search students in real-time** by name, email, phone number, or course.
2. **Record payment details** (amount, payment method, transaction notes).
3. **Confirm payment with a safety popup modal** preventing accidental updates.
4. **Instantly write payment status updates back to Google Sheets**.
5. **Run completely free** on hosting platforms like [Render.com](https://render.com/), [Hugging Face Spaces](https://huggingface.co/spaces), or [PythonAnywhere](https://www.pythonanywhere.com/).

---

## 🚀 Quick Setup Guide

### Step 1: Set Up Google Cloud Service Account (3 minutes)

To allow the Python app to access and update your Google Sheet:

1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a **New Project** (e.g., `Student-Payment-Hub`).
3. In the sidebar, go to **APIs & Services > Library**:
   - Search for **Google Sheets API** and click **Enable**.
   - Search for **Google Drive API** and click **Enable**.
4. Go to **APIs & Services > Credentials**:
   - Click **+ Create Credentials** > **Service Account**.
   - Fill in any name (e.g., `sheets-editor`) and click **Create & Continue** -> **Done**.
5. Click on the created Service Account email, navigate to the **Keys** tab, click **Add Key > Create New Key**, select **JSON**, and click **Create**.
6. A JSON file (`credentials.json`) will automatically download to your computer.

---

### Step 2: Share Your Google Sheet

1. Open the **Google Sheet** connected to your Google Form.
2. Click the blue **Share** button in the top-right corner.
3. Copy the **Service Account Email** (looks like `something@project-id.iam.gserviceaccount.com` inside your `credentials.json`).
4. Paste it into the Share dialog, set role to **Editor**, and click **Share**.

---

### Step 3: Run the App Locally

1. Place your downloaded JSON file into the project directory as `credentials.json` (or set environment variables).
2. Create a `.env` file from the provided `.env.example`:

   ```env
   SPREADSHEET_NAME_OR_ID=YOUR_GOOGLE_SHEET_ID_OR_NAME
   GOOGLE_CREDENTIALS_FILE=credentials.json
   ```

   *(Note: You can get your Spreadsheet ID from its URL: `https://docs.google.com/spreadsheets/d/`**`YOUR_SPREADSHEET_ID`**`/edit`)*

3. Install dependencies & run:

   ```bash
   pip install -r requirements.txt
   python app.py
   ```

4. Open your browser at `http://127.0.0.1:5000`.

---

## 🌐 Deploying to Free Services

### Option A: Render.com (Recommended - 100% Free Web Service)

1. Create a free account on [Render.com](https://render.com/).
2. Push this folder to GitHub/GitLab.
3. Click **New +** > **Web Service** on Render and connect your repository.
4. Set settings:
   - **Environment**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app`
5. Under **Environment Variables**, add:
   - `SPREADSHEET_NAME_OR_ID`: Your Google Sheet ID.
   - `GOOGLE_CREDENTIALS_JSON`: Paste the entire content of your `credentials.json` file as a string.
6. Click **Create Web Service**! Render will deploy your live web app with HTTPS.

---

### Option B: Hugging Face Spaces (Free Docker/Python App Hosting)

1. Create a free Space on [Hugging Face](https://huggingface.co/spaces) with **Gradio/Docker/Flask**.
2. Upload files and configure environment variables in Space Settings.

---

## 🛡️ Features Overview

- 🔍 **Instant Search-as-You-Type**: Zero delays when filtering large lists of students.
- 💳 **Payment Workflow**: Updates `Payment Status`, `Paid Amount`, `Payment Date`, `Payment Method`, and `Notes` in the sheet.
- ⚠️ **Confirmation Modal**: Popup dialog prevents accidental misclicks.
- 🔄 **Auto-Init Columns**: Automatically adds required payment columns to your Google Sheet header row if they don't exist yet.
- 🧪 **Demo Preview Mode**: If credentials aren't set up yet, the app gracefully runs in demo mode with sample student data so you can test the UI right away.
