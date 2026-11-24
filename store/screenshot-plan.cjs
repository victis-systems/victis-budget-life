// Play Store screenshots for Budget Life: the made-up sample data loaded
// into the app and the screens to capture. Used by
// .github/workflows/store-screenshots.yml; nothing here ships in the app.
module.exports = {
  // Runs inside the app's page. Returns localStorage flags and app records.
  seed: function () {
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var day = function (offset) {
      var d = new Date(); d.setDate(d.getDate() - offset);
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    };
    var month = new Date().toISOString().slice(0, 7);
    var monthsAgo = function (k) { var d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - k); return d.toISOString().slice(0, 7); };
    var paid = {};
    ["b1", "b2", "b3"].forEach(function (id, i) { paid[id + "_" + month] = true; paid[id + "_" + month + "_date"] = day(10 - i * 3); });
    // Earlier months: most bills paid, so the graphs have a history.
    for (var k = 1; k <= 5; k++) {
      ["b1", "b2", "b3", "b4", "b5", "b6"].forEach(function (id, i) {
        if ((i + k) % 5 === 0) return;
        paid[id + "_" + monthsAgo(k)] = true;
        paid[id + "_" + monthsAgo(k) + "_date"] = monthsAgo(k) + "-" + pad(2 + i * 3);
      });
    }
    var spent = function (id, offset, amount, label, category) {
      return { id: id, amount: amount, label: label, category: category, note: "", date: day(offset), month: month };
    };
    return {
      local: { vs_budget_first_launch_done: "1", vs_welcome_seen: "1" },
      storage: {
        ft_finance_incomes: [
          { id: "i1", label: "Paycheck", amount: "3200" },
          { id: "i2", label: "Weekend delivery driving", amount: "450" }
        ],
        ft_finance_bills: [
          { id: "b1", name: "Rent", category: "Housing", amount: 1350, dueDay: 1 },
          { id: "b2", name: "Electric", category: "Utilities", amount: 96, dueDay: 8 },
          { id: "b3", name: "Phone", category: "Utilities", amount: 45, dueDay: 12 },
          { id: "b4", name: "Car insurance", category: "Insurance", amount: 128, dueDay: 18 },
          { id: "b5", name: "Internet", category: "Utilities", amount: 60, dueDay: 21 },
          { id: "b6", name: "Streaming", category: "Subscriptions", amount: 16, dueDay: 25 }
        ],
        ft_finance_log: paid,
        ft_finance_debts: [
          { id: "d1", name: "Credit card", balance: 2340, apr: 24.99, limit: 4000, type: "revolving", minPayment: 70 },
          { id: "d2", name: "Car loan", balance: 8900, apr: 6.9, limit: 0, type: "good", minPayment: 285 }
        ],
        ft_finance_savings_goals: [
          { id: "s1", name: "Emergency fund", target: 3000, saved: 1150 },
          { id: "s2", name: "Holiday gifts", target: 400, saved: 260 }
        ],
        ft_finance_expenses: [
          spent(1, 0, 42.18, "Groceries", "Food & Dining"),
          spent(2, 1, 11.5, "Lunch out", "Food & Dining"),
          spent(3, 2, 38.0, "Gas", "Transportation"),
          spent(4, 3, 24.99, "Shoes for work", "Shopping"),
          spent(5, 5, 63.4, "Groceries", "Food & Dining"),
          spent(6, 6, 14.0, "Movie", "Entertainment")
        ].concat([1, 2, 3, 4, 5].reduce(function (all, k) {
          var m = monthsAgo(k);
          return all.concat([
            { id: 100 + k * 10, amount: 180 + k * 23, label: "Groceries", category: "Food & Dining", note: "", date: m + "-09", month: m },
            { id: 101 + k * 10, amount: 60 + k * 7, label: "Gas", category: "Transportation", note: "", date: m + "-14", month: m },
            { id: 102 + k * 10, amount: 25 + k * 4, label: "Night out", category: "Entertainment", note: "", date: m + "-20", month: m }
          ]);
        }, []))
      }
    };
  },
  shots: [
    { name: "home", steps: [{ top: true }] },
    { name: "income", steps: [{ click: "Income", nth: "last", wait: 1800 }, { top: true }] },
    { name: "bills", steps: [{ click: "Bills", nth: "last", wait: 1800 }, { top: true }] },
    { name: "debts", steps: [{ click: "More", nth: "last", wait: 1500 }, { click: "Credit & Interest", wait: 2000 }, { top: true }] },
    { name: "savings", steps: [{ click: "Home", nth: "last", wait: 1800 }, { scrollTo: "Savings goals" }] },
    { name: "graphs", steps: [{ click: "Graphs", nth: "last", wait: 2500 }, { top: true }] },
    { name: "lock", steps: [{ click: "Home", nth: "last", wait: 1500 }, { top: true }, { eval: "document.querySelector('[title=\"Privacy lock\"]').click()", wait: 2000 }] }
  ]
};
