/**
 * External Obligations Page Logic
 */

let allObligations = [];

/**
 * Initialize the page
 */
async function initExternalObligationsPage() {
    showLoading('جاري تحميل البيانات...');
    try {
        allObligations = await getExternalObligations();
        renderObligationsTable();
    } catch (error) {
        console.error('Error initializing External Obligations page:', error);
        showToast('error', 'خطأ', 'فشل في تحميل البيانات');
    } finally {
        hideLoading();
    }
}

/**
 * Render the obligations table
 */
function renderObligationsTable() {
    const tbody = document.getElementById('externalObligationsBody');
    if (!tbody) return;

    const filterType = document.getElementById('extFilterType').value;

    let filtered = allObligations;
    if (filterType !== 'all') {
        filtered = allObligations.filter(o => o.type === filterType);
    }

    // Sort by date descending
    filtered.sort((a, b) => new Date(b.date) - new Date(a.date));

    tbody.innerHTML = '';
    filtered.forEach(item => {
        const row = document.createElement('tr');
        const typeLabel = item.type === 'debt' ? 'مبلغ علي' : 'مبلغ لي';
        const typeClass = item.type === 'debt' ? 'status-deficit' : 'status-surplus';

        row.innerHTML = `
            <td><input type="checkbox" class="obligation-checkbox" value="${item.id}"></td>
            <td style="font-weight: 500;">${item.entity}</td>
            <td style="font-weight: bold;">${formatMoney(item.amount)}</td>
            <td><span class="sap-badge ${typeClass}">${typeLabel}</span></td>
            <td>${item.date}</td>
            <td style="font-size: 0.9rem; color: #666;">${item.description || '-'}</td>
            <td><span class="sap-badge">${item.status === 'paid' ? 'تم السداد' : 'معلق'}</span></td>
            <td>
                <div style="display: flex; gap: 5px;">
                    <button class="btn-sap btn-transparent" onclick="editObligation('${item.id}')" title="تعديل">✏️</button>
                    <button class="btn-sap btn-transparent" onclick="deleteObligation('${item.id}')" style="color: var(--sap-error);" title="حذف">🗑️</button>
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 2rem; color: #999;">لا توجد بيانات للعرض</td></tr>';
    }
}

/**
 * Show the add/edit form
 */
function showObligationForm(id = null) {
    const modal = document.getElementById('obligationModal');
    const form = document.getElementById('obligationForm');
    const title = document.getElementById('obligationModalTitle');

    form.reset();
    document.getElementById('obligationId').value = '';
    document.getElementById('extDate').valueAsDate = new Date();

    if (id) {
        const item = allObligations.find(o => o.id === id);
        if (item) {
            title.textContent = 'تعديل متعلق مالي';
            document.getElementById('obligationId').value = item.id;
            document.getElementById('extEntity').value = item.entity;
            document.getElementById('extAmount').value = item.amount;
            document.getElementById('extType').value = item.type;
            document.getElementById('extDate').value = item.date;
            document.getElementById('extDescription').value = item.description || '';
        }
    } else {
        title.textContent = 'إضافة متعلق مالي جديد';
    }

    modal.style.display = 'flex';
}

/**
 * Close the modal
 */
function closeObligationModal() {
    document.getElementById('obligationModal').style.display = 'none';
}

/**
 * Handle form submission
 */
async function handleObligationSubmit(event) {
    event.preventDefault();

    const id = document.getElementById('obligationId').value;
    const item = {
        id: id || Date.now().toString(),
        entity: document.getElementById('extEntity').value,
        amount: parseFloat(document.getElementById('extAmount').value),
        type: document.getElementById('extType').value,
        date: document.getElementById('extDate').value,
        description: document.getElementById('extDescription').value,
        status: 'pending',
        updatedAt: new Date().toISOString()
    };

    showLoading('جاري الحفظ...');
    try {
        if (id) {
            const index = allObligations.findIndex(o => o.id === id);
            if (index !== -1) allObligations[index] = item;
        } else {
            item.createdAt = new Date().toISOString();
            allObligations.push(item);
        }

        await saveExternalObligations(allObligations);
        closeObligationModal();
        renderObligationsTable();
        showToast('success', 'تم الحفظ', 'تم حفظ البيانات بنجاح');
    } catch (error) {
        console.error('Error saving obligation:', error);
        showToast('error', 'خطأ', 'فشل في حفظ البيانات');
    } finally {
        hideLoading();
    }
}

/**
 * Edit an obligation
 */
function editObligation(id) {
    showObligationForm(id);
}

/**
 * Delete an obligation
 */
async function deleteObligation(id) {
    if (!confirm('هل أنت متأكد من حذف هذا البند؟')) return;

    showLoading('جاري الحذف...');
    try {
        allObligations = allObligations.filter(o => o.id !== id);
        await saveExternalObligations(allObligations);
        renderObligationsTable();
        showToast('success', 'تم الحذف', 'تم حذف البند بنجاح');
    } catch (error) {
        console.error('Error deleting obligation:', error);
        showToast('error', 'خطأ', 'فشل في حذف البند');
    } finally {
        hideLoading();
    }
}

/**
 * Toggle select all checkboxes
 */
function toggleSelectAllObligations(checked) {
    const checkboxes = document.querySelectorAll('.obligation-checkbox');
    checkboxes.forEach(cb => cb.checked = checked);
}

/**
 * Share selected obligations as text
 */
function shareSelectedObligations() {
    const selectedIds = Array.from(document.querySelectorAll('.obligation-checkbox:checked')).map(cb => cb.value);

    if (selectedIds.length === 0) {
        showToast('warning', 'تنبيه', 'يرجى تحديد بنود للمشاركة أولاً');
        return;
    }

    const selectedItems = allObligations.filter(o => selectedIds.includes(o.id));

    let shareText = `📝 *تقرير المتعلقات المالية*\n`;
    shareText += `التاريخ: ${new Date().toLocaleDateString('ar-SA')}\n\n`;

    let totalDebt = 0;
    let totalReceivable = 0;

    selectedItems.forEach((item, index) => {
        const typeIcon = item.type === 'debt' ? '🔴' : '🟢';
        const typeLabel = item.type === 'debt' ? 'دين علينا' : 'مستحق لنا';

        shareText += `${index + 1}. ${typeIcon} *${item.entity}*\n`;
        shareText += `   - المبلغ: ${formatMoney(item.amount)}\n`;
        shareText += `   - النوع: ${typeLabel}\n`;
        shareText += `   - التاريخ: ${item.date}\n`;
        if (item.description) shareText += `   - البيان: ${item.description}\n`;
        shareText += `-------------------\n`;

        if (item.type === 'debt') totalDebt += item.amount;
        else totalReceivable += item.amount;
    });

    shareText += `\n💰 *الملخص للمحدد:*\n`;
    shareText += `🔴 إجمالي الديون: ${formatMoney(totalDebt)}\n`;
    shareText += `🟢 إجمالي المستحقات: ${formatMoney(totalReceivable)}\n`;
    shareText += `⚖️ الصافي: ${formatMoney(totalReceivable - totalDebt)}`;

    // Try to use Web Share API
    if (navigator.share) {
        navigator.share({
            title: 'المتعلقات المالية',
            text: shareText
        }).catch(err => {
            copyToClipboard(shareText);
        });
    } else {
        copyToClipboard(shareText);
    }
}

/**
 * Copy text to clipboard
 */
function copyToClipboard(text) {
    const textArea = document.createElement("textarea");
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
        document.execCommand('copy');
        showToast('success', 'تم النسخ', 'تم نسخ النص للحافظة لمشاركته');
    } catch (err) {
        console.error('Fallback: Oops, unable to copy', err);
    }
    document.body.removeChild(textArea);
}

// Global exposure
window.initExternalObligationsPage = initExternalObligationsPage;
window.renderObligationsTable = renderObligationsTable;
window.showObligationForm = showObligationForm;
window.closeObligationModal = closeObligationModal;
window.handleObligationSubmit = handleObligationSubmit;
window.editObligation = editObligation;
window.deleteObligation = deleteObligation;
window.toggleSelectAllObligations = toggleSelectAllObligations;
window.shareSelectedObligations = shareSelectedObligations;
