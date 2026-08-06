// Client-side Application Logic - ClassPass Payment Hub
document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let allStudents = [];
    let filteredStudents = [];
    let selectedStudent = null;
    let pendingPaymentData = null;
    let activeFilter = 'all';

    // DOM Elements
    const connectionStatus = document.getElementById('connectionStatus');
    const statusText = document.getElementById('statusText');
    const demoBanner = document.getElementById('demoBanner');
    const btnRefresh = document.getElementById('btnRefresh');

    const statTotal = document.getElementById('statTotal');
    const statPaid = document.getElementById('statPaid');
    const statPending = document.getElementById('statPending');
    const statCollected = document.getElementById('statCollected');

    const searchInput = document.getElementById('searchInput');
    const btnClearSearch = document.getElementById('btnClearSearch');
    const filterBtns = document.querySelectorAll('.filter-btn');

    const loadingSpinner = document.getElementById('loadingSpinner');
    const studentsGrid = document.getElementById('studentsGrid');
    const emptyState = document.getElementById('emptyState');

    // Modals & Form
    const paymentModal = document.getElementById('paymentModal');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const btnCancelModal = document.getElementById('btnCancelModal');
    const btnSubmitPayment = document.getElementById('btnSubmitPayment');
    
    const formSmsOpted = document.getElementById('formSmsOpted');
    const feeSmsAmount = document.getElementById('feeSmsAmount');
    const feeTotalDisplay = document.getElementById('feeTotalDisplay');
    const formAmount = document.getElementById('formAmount');

    const confirmModal = document.getElementById('confirmModal');
    const btnCancelConfirm = document.getElementById('btnCancelConfirm');
    const btnFinalConfirm = document.getElementById('btnFinalConfirm');

    // Toast
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');

    // Initialize App
    checkConfig();
    fetchStudents();

    // Event Listeners
    btnRefresh.addEventListener('click', () => fetchStudents());

    searchInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        btnClearSearch.classList.toggle('hidden', val.length === 0);
        applyFilterAndSearch();
    });

    btnClearSearch.addEventListener('click', () => {
        searchInput.value = '';
        btnClearSearch.classList.add('hidden');
        applyFilterAndSearch();
    });

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilter = btn.dataset.filter;
            applyFilterAndSearch();
        });
    });

    // SMS Checkbox Toggle Listener -> Dynamic Price Recalculation
    formSmsOpted.addEventListener('change', () => {
        recalculatePayableFee();
    });

    // Modal Close Listeners
    btnCloseModal.addEventListener('click', () => hideModal(paymentModal));
    btnCancelModal.addEventListener('click', () => hideModal(paymentModal));
    btnCancelConfirm.addEventListener('click', () => hideModal(confirmModal));

    // Submit Payment Form -> Triggers Confirmation Modal
    btnSubmitPayment.addEventListener('click', () => {
        const amount = formAmount.value;
        const status = document.getElementById('formPaymentStatus').value;
        const method = document.getElementById('formMethod').value;
        const notes = document.getElementById('formNotes').value;
        const isSmsOpted = formSmsOpted.checked;

        if (!selectedStudent) return;

        pendingPaymentData = {
            row_index: selectedStudent.row_index,
            sms_opted: isSmsOpted,
            status: status,
            amount: amount || '0',
            method: method,
            notes: notes
        };

        // Populate Confirmation Modal
        document.getElementById('confirmStudentName').textContent = selectedStudent.Name;
        document.getElementById('confirmSmsStatus').textContent = isSmsOpted ? 'Yes (අවශ්‍යයි - LKR 250)' : 'No (නැත - Unticked)';
        document.getElementById('confirmAmount').textContent = `LKR ${pendingPaymentData.amount} (${pendingPaymentData.method})`;
        document.getElementById('confirmStatus').textContent = pendingPaymentData.status;

        hideModal(paymentModal);
        showModal(confirmModal);
    });

    // Final Confirm -> Send API Request to update Google Sheet
    btnFinalConfirm.addEventListener('click', async () => {
        if (!pendingPaymentData) return;

        btnFinalConfirm.disabled = true;
        btnFinalConfirm.style.opacity = '0.7';

        try {
            const res = await fetch('/api/payment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(pendingPaymentData)
            });

            const data = await res.json();

            if (data.success) {
                showToast(data.message || 'Payment & SMS preference updated in Google Sheet!');
                hideModal(confirmModal);
                fetchStudents(); // Refresh sheet list
            } else {
                alert('Error updating payment: ' + (data.error || 'Unknown error'));
            }
        } catch (err) {
            alert('Network error while updating payment: ' + err.message);
        } finally {
            btnFinalConfirm.disabled = false;
            btnFinalConfirm.style.opacity = '1';
            pendingPaymentData = null;
        }
    });

    // API Functions
    async function checkConfig() {
        try {
            const res = await fetch('/api/config');
            const data = await res.json();
            if (data.configured) {
                connectionStatus.className = 'status-pill status-connected';
                statusText.textContent = 'Google Sheets Live';
                demoBanner.classList.add('hidden');
            } else {
                connectionStatus.className = 'status-pill status-demo';
                statusText.textContent = 'Demo Mode (Local)';
                demoBanner.classList.remove('hidden');
            }
        } catch (e) {
            console.error('Config check failed:', e);
        }
    }

    async function fetchStudents() {
        showLoading(true);
        try {
            const res = await fetch('/api/students');
            const data = await res.json();

            if (data.success) {
                allStudents = data.students || [];
                updateStats(allStudents);
                applyFilterAndSearch();
            } else {
                alert('Failed to fetch students: ' + data.error);
            }
        } catch (err) {
            console.error('Error fetching students:', err);
        } finally {
            showLoading(false);
        }
    }

    function applyFilterAndSearch() {
        const query = searchInput.value.toLowerCase().trim();

        filteredStudents = allStudents.filter(student => {
            // Status Filter
            const matchesStatus = (activeFilter === 'all') ||
                (student['Payment Status'].toLowerCase() === activeFilter.toLowerCase());

            // Search Query
            const name = (student.Name || '').toLowerCase();
            const email = (student.Email || '').toLowerCase();
            const phone = (student.Phone || '').toLowerCase();
            const course = (student.Course || '').toLowerCase();

            const matchesSearch = !query || 
                name.includes(query) || 
                email.includes(query) || 
                phone.includes(query) || 
                course.includes(query);

            return matchesStatus && matchesSearch;
        });

        renderStudentsGrid(filteredStudents);
    }

    function updateStats(students) {
        let total = students.length;
        let paidCount = 0;
        let pendingCount = 0;
        let totalRev = 0;

        students.forEach(st => {
            const status = (st['Payment Status'] || '').toLowerCase();
            const amt = parseFloat(st['Paid Amount']) || 0;
            totalRev += amt;

            if (status === 'paid') {
                paidCount++;
            } else {
                pendingCount++;
            }
        });

        statTotal.textContent = total;
        statPaid.textContent = paidCount;
        statPending.textContent = pendingCount;
        statCollected.textContent = 'LKR ' + totalRev.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 2});
    }

    function renderStudentsGrid(students) {
        studentsGrid.innerHTML = '';

        if (students.length === 0) {
            emptyState.classList.remove('hidden');
            studentsGrid.classList.add('hidden');
            return;
        }

        emptyState.classList.add('hidden');
        studentsGrid.classList.remove('hidden');

        students.forEach(st => {
            const card = createStudentCard(st);
            studentsGrid.appendChild(card);
        });
    }

    function createStudentCard(student) {
        const card = document.createElement('div');
        card.className = 'student-card';

        const status = student['Payment Status'] || 'Unpaid';
        let badgeClass = 'badge-pending';
        if (status.toLowerCase() === 'paid') badgeClass = 'badge-paid';
        if (status.toLowerCase() === 'partial') badgeClass = 'badge-partial';

        const initials = getInitials(student.Name);
        const smsBadge = student.SMS_Opted ? 
            `<span class="tag tag-row" style="color:#10b981; border: 1px solid rgba(16,185,129,0.3)">📱 SMS: Yes (LKR 250)</span>` : 
            `<span class="tag" style="color:#94a3b8">📱 SMS: No</span>`;

        card.innerHTML = `
            <div class="student-card-header">
                <div class="avatar">${initials}</div>
                <div class="student-details">
                    <h3 class="student-name">${escapeHtml(student.Name)}</h3>
                    <p class="student-email">${escapeHtml(student.Email || 'No email provided')}</p>
                </div>
                <span class="status-badge ${badgeClass}">${status}</span>
            </div>

            <div class="student-card-body">
                <div class="info-item"><span>Phone:</span> <strong>${escapeHtml(student.Phone || 'N/A')}</strong></div>
                <div class="info-item"><span>Course:</span> <strong>${escapeHtml(student.Course || 'General')}</strong></div>
                <div class="info-item"><span>SMS Preference:</span> <strong>${student.SMS_Opted ? 'Yes (අවශ්‍යයි)' : 'No (නැත)'}</strong></div>
                <div class="info-item"><span>Total Payable:</span> <strong style="color:#10b981">LKR ${student.Payable_Amount}</strong></div>
                <div class="info-item"><span>Amount Paid:</span> <strong>LKR ${escapeHtml(student['Paid Amount'] || '0')}</strong></div>
                ${student['Payment Method'] ? `<div class="info-item"><span>Method:</span> <strong>${escapeHtml(student['Payment Method'])}</strong></div>` : ''}
                ${student['Payment Date'] ? `<div class="info-item"><span>Paid On:</span> <strong>${escapeHtml(student['Payment Date'])}</strong></div>` : ''}
            </div>

            <div class="student-card-footer">
                <button class="btn btn-primary btn-action btn-take-payment">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="12" y1="1" x2="12" y2="23"></line>
                        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                    ${status.toLowerCase() === 'paid' ? 'Edit Payment' : 'Take Payment'}
                </button>
            </div>
        `;

        card.querySelector('.btn-take-payment').addEventListener('click', () => {
            openPaymentModal(student);
        });

        return card;
    }

    function openPaymentModal(student) {
        selectedStudent = student;
        document.getElementById('formRowIndex').value = student.row_index;
        document.getElementById('modalStudentAvatar').textContent = getInitials(student.Name);
        document.getElementById('modalStudentName').textContent = student.Name;
        document.getElementById('modalStudentEmail').textContent = student.Email || 'No Email';
        document.getElementById('modalStudentCourse').textContent = student.Course || 'Standard Course';
        document.getElementById('modalStudentRowIndex').textContent = `Sheet Row #${student.row_index}`;

        // Set SMS Checkbox state from student record
        formSmsOpted.checked = Boolean(student.SMS_Opted);

        // Recalculate price breakdown
        recalculatePayableFee();

        document.getElementById('formPaymentStatus').value = 'Paid';
        document.getElementById('formMethod').value = student['Payment Method'] || 'Cash';
        document.getElementById('formNotes').value = student['Notes'] || '';

        showModal(paymentModal);
    }

    function recalculatePayableFee() {
        const isSms = formSmsOpted.checked;
        const idCardFee = 150;
        const smsFee = isSms ? 250 : 0;
        const total = idCardFee + smsFee;

        feeSmsAmount.textContent = isSms ? 'LKR 250' : 'LKR 0 (Unticked)';
        feeTotalDisplay.textContent = `LKR ${total}`;
        formAmount.value = total;
    }

    function showModal(modal) {
        modal.classList.remove('hidden');
    }

    function hideModal(modal) {
        modal.classList.add('hidden');
    }

    function showLoading(isLoading) {
        if (isLoading) {
            loadingSpinner.classList.remove('hidden');
            studentsGrid.classList.add('hidden');
            emptyState.classList.add('hidden');
        } else {
            loadingSpinner.classList.add('hidden');
        }
    }

    function showToast(msg) {
        toastMessage.textContent = msg;
        toast.classList.remove('hidden');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 4000);
    }

    function getInitials(name) {
        if (!name) return 'ST';
        const parts = name.trim().split(' ');
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return name.slice(0, 2).toUpperCase();
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
});
