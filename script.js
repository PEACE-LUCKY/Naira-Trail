
/*nairatrail shared financial data and functionality*/


/*storage*/

const TRANSACTIONS_KEY = 'nairaTrailTransactions';
const BUDGET_KEY = 'nairaTrailBudget';

function loadTransactions() {
    try {
        const savedTransactions = JSON.parse(
            localStorage.getItem(TRANSACTIONS_KEY)
        );

        return Array.isArray(savedTransactions) ? savedTransactions : [];
    } catch (error) {
        console.error('Could not load transactions:', error);
        return [];
    }
}

function saveTransactions() {
    localStorage.setItem(
        TRANSACTIONS_KEY,
        JSON.stringify(transactions)
    );
}

function loadBudget() {
    try {
        const savedBudget = JSON.parse(
            localStorage.getItem(BUDGET_KEY)
        );

        if (
            savedBudget &&
            typeof savedBudget.amount === 'number' &&
            typeof savedBudget.month === 'string'
        ) {
            return savedBudget;
        }

        return null;
    } catch (error) {
        console.error('Could not load budget:', error);
        return null;
    }
}

function saveBudget() {
    localStorage.setItem(
        BUDGET_KEY,
        JSON.stringify(budget)
    );
}


/*shared variable and utilities*/

let transactions = loadTransactions();
let budget = loadBudget();

let editingTransactionId = null;

const currencyFormatter = new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

function formatCurrency(amount) {
    return currencyFormatter.format(Number(amount) || 0);
}

function getCurrentMonth() {
    const now = new Date();

    return `${now.getFullYear()}-${String(
        now.getMonth() + 1
    ).padStart(2, '0')}`;
}

function getCurrentDate() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

function getCurrentMonthTransactions() {
    const currentMonth = getCurrentMonth();

    return transactions.filter(transaction =>
        transaction.date.startsWith(currentMonth)
    );
}

function getTotalIncome(records = transactions) {
    return records
        .filter(transaction => transaction.type === 'income')
        .reduce((total, transaction) => total + transaction.amount, 0);
}

function getTotalExpenses(records = transactions) {
    return records
        .filter(transaction => transaction.type === 'expense')
        .reduce((total, transaction) => total + transaction.amount, 0);
}

function getElement(id) {
    return document.getElementById(id);
}

function updateText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = value;
    }
}


/*chart helpers*/

const chartInstances = {};

function createChart(id, configuration) {
    const canvas = getElement(id);

    if (!canvas || typeof Chart === 'undefined') {
        return;
    }

    if (chartInstances[id]) {
        chartInstances[id].destroy();
    }

    chartInstances[id] = new Chart(canvas, configuration);
}

function getLastSixMonths() {
    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();

        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        months.push({
            key: `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, '0')}`,

            label: date.toLocaleDateString('en-NG', {
                month: 'short'
            })
        });
    }

    return months;
}

function getMonthlyChartData(type) {
    const months = getLastSixMonths();

    return months.map(month => {
        return transactions
            .filter(transaction =>
                transaction.date.startsWith(month.key) &&
                transaction.type === type
            )
            .reduce((total, transaction) => total + transaction.amount, 0);
    });
}

function getCategoryData() {
    const expenses = transactions.filter(
        transaction => transaction.type === 'expense'
    );

    const categories = {};

    expenses.forEach(transaction => {
        categories[transaction.category] =
            (categories[transaction.category] || 0) + transaction.amount;
    });

    return categories;
}


/*overview page*/

function initializeOverview() {
    if (!getElement('totalBalance')) {
        return;
    }

    const income = getTotalIncome();
    const expenses = getTotalExpenses();
    const balance = income - expenses;

    const currentMonthExpenses = getTotalExpenses(
        getCurrentMonthTransactions()
    );

    const currentMonthBudget =
        budget && budget.month === getCurrentMonth()
            ? budget.amount
            : 0;

    const remainingBudget = currentMonthBudget - currentMonthExpenses;

    updateText('totalBalance', formatCurrency(balance));
    updateText('totalIncome', formatCurrency(income));
    updateText('totalExpenses', formatCurrency(expenses));
    updateText(
        'remainingBudget',
        formatCurrency(remainingBudget)
    );

    renderOverviewBudget();
    renderRecentTransactions();
    renderOverviewCharts();
}

function renderOverviewBudget() {
    const currentMonthBudget =
        budget && budget.month === getCurrentMonth()
            ? budget.amount
            : 0;

    const spent = getTotalExpenses(
        getCurrentMonthTransactions()
    );

    const remaining = currentMonthBudget - spent;

    const percentage = currentMonthBudget > 0
        ? (spent / currentMonthBudget) * 100
        : 0;

    updateText('budgetAmount', formatCurrency(currentMonthBudget));
    updateText('budgetSpent', formatCurrency(spent));

    updateText(
        'budgetPercentage',
        `${Math.round(percentage)}% used`
    );

    const progress = getElement('budgetProgress');

    if (progress) {
        progress.style.width = `${Math.min(percentage, 100)}%`;
    }

    const status = getElement('budgetStatus');

    if (status) {
        if (currentMonthBudget === 0) {
            status.textContent = 'No monthly budget set yet.';
        } else if (remaining < 0) {
            status.textContent = 'You have exceeded your monthly budget.';
        } else {
            status.textContent =
                `${formatCurrency(remaining)} remaining this month.`;
        }
    }
}

function renderRecentTransactions() {
    const container = getElement('recentTransactionList');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const recentTransactions = [...transactions]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5);

    if (recentTransactions.length === 0) {
        const emptyMessage = document.createElement('p');

        emptyMessage.className = 'empty-state';
        emptyMessage.textContent =
            'No transactions yet. Add your first transaction to get started.';

        container.appendChild(emptyMessage);
        return;
    }

    recentTransactions.forEach(transaction => {
        container.appendChild(createTransactionRow(transaction));
    });
}

function renderOverviewCharts() {
    const months = getLastSixMonths();

    createChart('incomeExpenseChart', {
        type: 'bar',

        data: {
            labels: months.map(month => month.label),

            datasets: [
                {
                    label: 'Income',
                    data: getMonthlyChartData('income'),
                    backgroundColor: '#43866B',
                    borderRadius: 5
                },
                {
                    label: 'Expenses',
                    data: getMonthlyChartData('expense'),
                    backgroundColor: '#A95F4B',
                    borderRadius: 5
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: 'bottom'
                }
            },

            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });

    const categoryData = getCategoryData();

    createChart('expenseCategoryChart', {
        type: 'doughnut',

        data: {
            labels: Object.keys(categoryData),

            datasets: [{
                data: Object.values(categoryData),

                backgroundColor: [
                    '#A95F4B',
                    '#D9B8A9',
                    '#829BC1',
                    '#D9A45B',
                    '#77716D',
                    '#43866B',
                    '#B9A1C8'
                ],

                borderWidth: 2,
                borderColor: '#FFFFFF'
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });
}


/*transaction page*/

function initializeTransactionsPage() {
    const transactionForm = getElement('transactionForm');

    if (!transactionForm) {
        return;
    }

    const dialog = getElement('transactionDialog');

    const openButton = getElement('openTransactionForm');
    const closeButton = getElement('closeTransactionForm');
    const cancelButton = getElement('cancelTransactionForm');

    const searchInput = getElement('transactionSearch');
    const categoryFilter = getElement('categoryFilter');
    const typeFilter = getElement('typeFilter');

    const dateInput = getElement('transactionDate');

    if (dateInput) {
        dateInput.value = getCurrentDate();
        dateInput.max = getCurrentDate();
    }

    openButton.addEventListener('click', () => {
        openTransactionDialog();
    });

    closeButton.addEventListener('click', () => {
        dialog.close();
    });

    cancelButton.addEventListener('click', () => {
        dialog.close();
    });

    searchInput.addEventListener('input', renderTransactionPage);
    categoryFilter.addEventListener('change', renderTransactionPage);
    typeFilter.addEventListener('change', renderTransactionPage);

    transactionForm.addEventListener('submit', handleTransactionSubmit);

    getElement('transactionList').addEventListener('click', event => {
        const editButton = event.target.closest('[data-edit-id]');
        const deleteButton = event.target.closest('[data-delete-id]');

        if (editButton) {
            editTransaction(editButton.dataset.editId);
        }

        if (deleteButton) {
            deleteTransaction(deleteButton.dataset.deleteId);
        }
    });

    renderTransactionPage();
}

function openTransactionDialog(transaction = null) {
    const dialog = getElement('transactionDialog');
    const form = getElement('transactionForm');

    form.reset();

    editingTransactionId = transaction ? transaction.id : null;

    updateText(
        'dialogTitle',
        transaction ? 'Edit Transaction' : 'Add Transaction'
    );

    updateText(
        'saveTransactionBtn',
        transaction ? 'Update Transaction' : 'Save Transaction'
    );

    if (transaction) {
        getElement('transactionTitle').value = transaction.title;
        getElement('transactionAmount').value = transaction.amount;
        getElement('transactionType').value = transaction.type;
        getElement('transactionCategory').value = transaction.category;
        getElement('transactionDate').value = transaction.date;
    } else {
        getElement('transactionDate').value = getCurrentDate();
    }

    dialog.showModal();

    getElement('transactionTitle').focus();
}

function handleTransactionSubmit(event) {
    event.preventDefault();

    const title = getElement('transactionTitle').value.trim();
    const amount = Number(getElement('transactionAmount').value);
    const type = getElement('transactionType').value;
    const category = getElement('transactionCategory').value;
    const date = getElement('transactionDate').value;

    if (!title || !category || !date || !Number.isFinite(amount) || amount <= 0) {
        alert('Please enter valid transaction details.');
        return;
    }

    if (date > getCurrentDate()) {
        alert('Transaction date cannot be in the future.');
        return;
    }

    const transactionData = {
        id: editingTransactionId || (
            window.crypto && crypto.randomUUID
                ? crypto.randomUUID()
                : String(Date.now())
        ),

        title,
        amount,
        type,
        category,
        date
    };

    if (editingTransactionId) {
        transactions = transactions.map(transaction =>
            transaction.id === editingTransactionId
                ? transactionData
                : transaction
        );
    } else {
        transactions.push(transactionData);
    }

    saveTransactions();

    getElement('transactionDialog').close();

    editingTransactionId = null;

    renderTransactionPage();
}

function renderTransactionPage() {
    renderTransactionSummary();
    renderTransactionList();
}

function renderTransactionSummary() {
    const income = getTotalIncome();
    const expenses = getTotalExpenses();

    updateText('transactionCount', transactions.length);
    updateText('transactionIncome', formatCurrency(income));
    updateText('transactionExpenses', formatCurrency(expenses));
    updateText('transactionNet', formatCurrency(income - expenses));
}

function renderTransactionList() {
    const container = getElement('transactionList');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const searchTerm = getElement('transactionSearch').value
        .trim()
        .toLowerCase();

    const selectedCategory = getElement('categoryFilter').value;
    const selectedType = getElement('typeFilter').value;

    const filteredTransactions = [...transactions]
        .filter(transaction => {
            const matchesSearch =
                transaction.title.toLowerCase().includes(searchTerm) ||
                transaction.category.toLowerCase().includes(searchTerm);

            const matchesCategory =
                selectedCategory === 'all' ||
                transaction.category === selectedCategory;

            const matchesType =
                selectedType === 'all' ||
                transaction.type === selectedType;

            return matchesSearch && matchesCategory && matchesType;
        })
        .sort((a, b) => b.date.localeCompare(a.date));

    if (filteredTransactions.length === 0) {
        const emptyMessage = document.createElement('p');

        emptyMessage.className = 'empty-state';
        emptyMessage.textContent = transactions.length === 0
            ? 'No transactions yet. Add your first transaction.'
            : 'No transactions match your search or filters.';

        container.appendChild(emptyMessage);
        return;
    }

    filteredTransactions.forEach(transaction => {
        container.appendChild(createTransactionRow(transaction, true));
    });
}

function createTransactionRow(transaction, showActions = false) {
    const row = document.createElement('div');

    row.className = 'transaction-item';

    const description = document.createElement('div');

    const title = document.createElement('p');
    title.textContent = transaction.title;
    title.style.fontWeight = '700';

    description.appendChild(title);

    if (showActions) {
        const actions = document.createElement('div');
        actions.className = 'transaction-actions';

        const editButton = document.createElement('button');
        editButton.type = 'button';
        editButton.textContent = 'Edit';
        editButton.className = 'text-link';
        editButton.dataset.editId = transaction.id;

        const deleteButton = document.createElement('button');
        deleteButton.type = 'button';
        deleteButton.textContent = 'Delete';
        deleteButton.className = 'danger-btn';
        deleteButton.dataset.deleteId = transaction.id;

        actions.append(editButton, deleteButton);
        description.appendChild(actions);
    }

    const category = document.createElement('span');
    category.textContent = transaction.category;

    const date = document.createElement('span');
    date.textContent = new Date(
        `${transaction.date}T00:00:00`
    ).toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });

    const amount = document.createElement('span');

    amount.className = `transaction-amount ${transaction.type}`;

    const sign = transaction.type === 'income' ? '+' : '-';

    amount.textContent = `${sign}${formatCurrency(transaction.amount)}`;

    row.append(description, category, date, amount);

    return row;
}

function editTransaction(id) {
    const transaction = transactions.find(item => item.id === id);

    if (transaction) {
        openTransactionDialog(transaction);
    }
}

function deleteTransaction(id) {
    const transaction = transactions.find(item => item.id === id);

    if (!transaction) {
        return;
    }

    const confirmed = confirm(
        `Are you sure you want to delete "${transaction.title}"?`
    );

    if (!confirmed) {
        return;
    }

    transactions = transactions.filter(item => item.id !== id);

    saveTransactions();

    renderTransactionPage();
}


/*budget page*/

function initializeBudgetPage() {
    const form = getElement('budgetForm');

    if (!form) {
        return;
    }

    const dialog = getElement('budgetDialog');

    getElement('openBudgetForm').addEventListener('click', () => {
        const currentBudget =
            budget && budget.month === getCurrentMonth()
                ? budget.amount
                : '';

        getElement('budgetInput').value = currentBudget;

        dialog.showModal();
    });

    getElement('closeBudgetForm').addEventListener('click', () => {
        dialog.close();
    });

    getElement('cancelBudgetForm').addEventListener('click', () => {
        dialog.close();
    });

    form.addEventListener('submit', event => {
        event.preventDefault();

        const amount = Number(getElement('budgetInput').value);

        if (!Number.isFinite(amount) || amount <= 0) {
            alert('Please enter a valid budget amount.');
            return;
        }

        budget = {
            amount,
            month: getCurrentMonth()
        };

        saveBudget();

        dialog.close();

        renderBudgetPage();
    });

    renderBudgetPage();
}

function renderBudgetPage() {
    const currentMonthBudget =
        budget && budget.month === getCurrentMonth()
            ? budget.amount
            : 0;

    const spent = getTotalExpenses(
        getCurrentMonthTransactions()
    );

    const remaining = currentMonthBudget - spent;

    const percentage = currentMonthBudget > 0
        ? (spent / currentMonthBudget) * 100
        : 0;

    updateText('totalBudget', formatCurrency(currentMonthBudget));
    updateText('totalSpent', formatCurrency(spent));
    updateText('budgetRemaining', formatCurrency(remaining));

    updateText('budgetUsed', `${Math.round(percentage)}%`);

    updateText('budgetAmount', formatCurrency(currentMonthBudget));
    updateText('budgetSpent', formatCurrency(spent));

    updateText('budgetPercentage', `${Math.round(percentage)}% used`);

    const progress = getElement('budgetProgress');

    if (progress) {
        progress.style.width = `${Math.min(percentage, 100)}%`;

        if (percentage > 100) {
            progress.style.background = '#C65F59';
        } else {
            progress.style.background = '#A95F4B';
        }
    }

    const status = getElement('budgetStatus');

    if (status) {
        if (currentMonthBudget === 0) {
            status.textContent = 'Set a budget to start tracking your spending.';
        } else if (remaining < 0) {
            status.textContent =
                `You have exceeded your budget by ${formatCurrency(Math.abs(remaining))}.`;
        } else {
            status.textContent =
                `${formatCurrency(remaining)} remaining this month.`;
        }
    }
}


/*analytics page*/

function initializeAnalyticsPage() {
    if (!getElement('analyticsIncome')) {
        return;
    }

    const income = getTotalIncome();
    const expenses = getTotalExpenses();

    updateText('analyticsIncome', formatCurrency(income));
    updateText('analyticsExpenses', formatCurrency(expenses));
    updateText('analyticsSavings', formatCurrency(income - expenses));

    updateText('analyticsTransactions', transactions.length);

    renderAnalyticsCharts();
    renderCategoryBreakdown();
}

function renderAnalyticsCharts() {
    const months = getLastSixMonths();

    createChart('analyticsIncomeExpenseChart', {
        type: 'bar',

        data: {
            labels: months.map(month => month.label),

            datasets: [
                {
                    label: 'Income',
                    data: getMonthlyChartData('income'),
                    backgroundColor: '#43866B',
                    borderRadius: 6
                },
                {
                    label: 'Expenses',
                    data: getMonthlyChartData('expense'),
                    backgroundColor: '#A95F4B',
                    borderRadius: 6
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: 'bottom'
                }
            },

            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });

    const categoryData = getCategoryData();

    createChart('analyticsCategoryChart', {
        type: 'doughnut',

        data: {
            labels: Object.keys(categoryData),

            datasets: [{
                data: Object.values(categoryData),

                backgroundColor: [
                    '#A95F4B',
                    '#D9B8A9',
                    '#829BC1',
                    '#D9A45B',
                    '#77716D',
                    '#43866B',
                    '#B9A1C8'
                ],

                borderWidth: 2,
                borderColor: '#FFFFFF'
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });

    createChart('analyticsTrendChart', {
        type: 'line',

        data: {
            labels: months.map(month => month.label),

            datasets: [{
                label: 'Monthly Expenses',
                data: getMonthlyChartData('expense'),

                borderColor: '#A95F4B',
                backgroundColor: 'rgba(169, 95, 75, 0.12)',

                fill: true,
                tension: 0.35,

                pointRadius: 4,
                pointBackgroundColor: '#A95F4B'
            }]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    position: 'bottom'
                }
            },

            scales: {
                y: {
                    beginAtZero: true
                }
            }
        }
    });
}

function renderCategoryBreakdown() {
    const container = getElement('categoryBreakdown');

    if (!container) {
        return;
    }

    container.replaceChildren();

    const categoryData = getCategoryData();

    const categories = Object.entries(categoryData)
        .sort((a, b) => b[1] - a[1]);

    if (categories.length === 0) {
        const emptyMessage = document.createElement('p');

        emptyMessage.className = 'empty-state';
        emptyMessage.textContent =
            'Your spending breakdown will appear here once you add transactions.';

        container.appendChild(emptyMessage);
        return;
    }

    categories.forEach(([category, amount]) => {
        const item = document.createElement('div');
        item.className = 'category-item';

        const name = document.createElement('p');
        name.textContent = category;

        const value = document.createElement('span');
        value.textContent = formatCurrency(amount);

        item.append(name, value);

        container.appendChild(item);
    });
}


/* initialize the current page*/

document.addEventListener('DOMContentLoaded', () => {
    initializeOverview();
    initializeTransactionsPage();
    initializeBudgetPage();
    initializeAnalyticsPage();
});
