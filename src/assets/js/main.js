document.addEventListener('DOMContentLoaded', () => {
  // Мобільне меню
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.navlinks');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.textContent = isOpen ? '✕' : '☰';
    });
  }

  // Стилі нових елементів кабінету та сторінки оплати
  if (document.head) {
    const style = document.createElement('style');
    style.textContent = `
      .copy-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px 28px;margin:16px 0}
      .copy-item strong{overflow-wrap:anywhere}
      .copy-btn{font:inherit;font-size:.85em;line-height:1.4;margin-left:8px;padding:1px 8px;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;cursor:pointer;opacity:.75}
      .pay-row{display:flex;flex-wrap:wrap;align-items:center;gap:24px;margin:16px 0}
      .qr-box{text-align:center}
      .qr-box img{background:#fff;border-radius:8px}
      @media (max-width:760px){.qr-box{display:none}}
      .stats{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:12px 32px;margin:14px 0}
      .stats strong{display:block;font-size:22px}
      .date-summary{cursor:pointer;font-weight:600;list-style:none;margin-bottom:10px}
      .date-summary::-webkit-details-marker{display:none}
      .date-summary::before{content:"▶";display:inline-block;margin-right:8px;transition:transform .2s}
      details[open]>.date-summary::before{transform:rotate(90deg)}
      .spinner{display:inline-block;width:1em;height:1em;margin-right:8px;vertical-align:-.15em;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .7s linear infinite}
      button[aria-busy="true"]{opacity:.75;cursor:wait}
      @keyframes spin{to{transform:rotate(360deg)}}
    `;
    document.head.appendChild(style);
  }

  // Телефон у форматі +380 XX XXX XX XX (кабінет учня та персоналу)
  const PHONE_FIELDS = '#phone, #s-phone';
  function formatPhone(value) {
    let d = value.replace(/\D/g, '');
    if (d.startsWith('380')) d = d.slice(3);
    else if (value.startsWith('+') && '380'.startsWith(d)) d = '';
    d = d.replace(/^0+/, '');
    if (d.length > 9 && d.startsWith('380')) d = d.slice(3);
    d = d.slice(0, 9);
    const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7)].filter(Boolean);
    return '+380 ' + parts.join(' ');
  }
  document.addEventListener('input', (e) => {
    if (e.target.matches && e.target.matches(PHONE_FIELDS)) e.target.value = formatPhone(e.target.value);
  });
  document.addEventListener('focusin', (e) => {
    if (e.target.matches && e.target.matches(PHONE_FIELDS) && !e.target.value) e.target.value = '+380 ';
  });
  document.addEventListener('focusout', (e) => {
    if (e.target.matches && e.target.matches(PHONE_FIELDS) && e.target.value.trim() === '+380') e.target.value = '';
  });

  // Кнопки «Копіювати» (сторінка оплати та кабінет)
  document.addEventListener('click', async (e) => {
    const button = e.target.closest && e.target.closest('[data-copy]');
    if (!button) return;
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = 'Скопійовано';
    } catch (err) {
      button.textContent = 'Виділіть і скопіюйте';
    }
  });

  // ===== Кабінет =====
  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwNP6qqpAGaYUjPfQLnJre8ZPrg1EQj42bM0gz2-meQJoy6CIgwYbSka2Ke5vlBdzk1Xg/exec";

  const loginSection = document.getElementById("login-section");
  const dashSection = document.getElementById("dashboard-section");
  if (!loginSection) return;

  const phoneForm = document.getElementById("phone-form");
  const setPassForm = document.getElementById("set-password-form");
  const loginForm = document.getElementById("login-form");
  const statusEl = document.getElementById("login-status");
  const backBtn = document.getElementById("back-btn");

  let currentPhone = "";

  function showStatus(msg, isError) {
    statusEl.textContent = msg || "";
    statusEl.className = "status-msg" + (isError ? " err" : "");
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  const MONTHS = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень",
    "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];

  function monthlyText(totals) {
    return (totals || [])
      .filter(t => t && typeof t.month === "string") // інший формат пропускаємо
      .map(t => MONTHS[Number(t.month.slice(5)) - 1] + ": " + t.attended)
      .join(", ");
  }

  function paymentClass(status) {
    const s = String(status || "").toLowerCase();
    if (/не ?оплач/.test(s) || s.includes("борг")) return "bad";
    if (s.includes("оплачено")) return "ok";
    if (s.includes("нагадати")) return "warn";
    return "";
  }

  // Показує, що запит обробляється, і не дає натиснути вдруге
  function setBusy(button, busy) {
    if (busy) {
      button.dataset.label = button.textContent;
      button.innerHTML = '<span class="spinner" aria-hidden="true"></span>Зачекайте…';
    } else {
      button.textContent = button.dataset.label;
    }
    button.disabled = busy;
    button.setAttribute("aria-busy", String(busy));
  }

  function renderDashboard(data) {
    const records = data.records || [];
    document.getElementById("student-name").textContent = data.student_name || "—";
    const container = document.getElementById("courses-container");
    container.innerHTML = "";

    // Реквізити спільні для всієї родини. Ті самі, що в pay.njk
    const PAY = {
      link: "https://pay.monobank.ua/TsOrWzFGiwis",
      name: "ФОП Леган Мар'ян Олегович",
      iban: "UA113220010000026006330044809",
      tax: "3417307196",
      card: "4035 2000 4222 0928"
    };
    const students = [...new Set(records.map(r => r.student_name || data.student_name))];

    // Абонементи: [назва, кількість занять, ціна, пільгова ціна].
    // Ті самі ціни, що в pay.njk. null = кількість не показуємо
    const TARIFFS = [
      ["Разове заняття", 1, 250, 175],
      ["Місячний абонемент", 4, 800, 560],
      ["Квартальний абонемент", 12, 2100, 1500],
      ["Річний абонемент", null, 7200, 5000]
    ];
    const QR = "data:image/png;base64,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";

    function tariffs() {
      const benefit = name => records.some(r => (r.student_name || data.student_name) === name && r.benefit);
      const mixed = new Set(students.map(benefit)).size > 1;
      // Якщо в дітей різні ціни, показуємо таблицю для кожної
      return (mixed ? students : students.slice(0, 1)).map(name => `
        <h3>Абонементи${mixed ? ": " + esc(name) : ""}</h3>
        <div class="tbl-wrap">
          <table>
            <thead><tr><th>Абонемент</th><th>Занять</th><th>Ціна</th></tr></thead>
            <tbody>${TARIFFS.map(([title, lessons, price, reduced]) => `
              <tr><td>${title}</td><td>${lessons ?? "—"}</td><td><strong>${benefit(name) ? reduced : price} грн</strong></td></tr>`).join("")}
            </tbody>
          </table>
        </div>`).join("");
    }

    function copyRow(label, value) {
      return `
        <div class="copy-item">${esc(label)}<br>
          <strong>${esc(value)}</strong><button type="button" class="copy-btn" data-copy="${esc(value)}">Копіювати</button>
        </div>`;
    }

    function requisites() {
      return `
        <a class="btn light" href="/pay.html">Тарифи та пільги</a>
        ${tariffs()}
        <div class="pay-row">
          <a class="btn" href="${PAY.link}" target="_blank" rel="noopener">Оплатити: monobank, Google Pay, Apple Pay</a>
          <div class="qr-box"><img src="${QR}" alt="QR-код для оплати" width="150" height="150"><br><small>Наведіть камеру телефона</small></div>
        </div>
        <div class="copy-list">
          ${students.map(name => copyRow("Призначення платежу", "Навчання, " + name)).join("")}
          ${copyRow("IBAN", PAY.iban)}
          ${copyRow("Отримувач", PAY.name)}
          ${copyRow("РНОКПП", PAY.tax)}
          ${copyRow("Або на картку", PAY.card)}
        </div>
        <p>Після оплати надішліть квитанцію. Оплата з’явиться в історії після перевірки.</p>`;
    }

    // Оплати всіх дітей разом, найновіші зверху
    function history() {
      const seen = new Set();
      const all = [];
      records.forEach(rec => {
        const key = rec.student_name + "|" + rec.course;
        if (seen.has(key)) return; // та сама історія в кожній локації
        seen.add(key);
        (rec.payments || []).forEach(p => all.push({ ...p, student: rec.student_name, course: rec.course }));
      });
      if (!all.length) return "<p>Оплат в історії поки немає.</p>";

      const order = d => String(d || "").split(".").reverse().join("");
      all.sort((a, b) => order(b.date).localeCompare(order(a.date)));

      return `
        <div class="tbl-wrap">
          <table>
            <thead><tr><th>Дата</th><th>Учень</th><th>Напрям</th><th>Сума</th><th>Занять</th><th>Коментар</th></tr></thead>
            <tbody>${all.map(p => `
              <tr>
                <td>${esc(p.date || "—")}</td>
                <td>${esc(p.student)}</td>
                <td>${esc(p.course)}</td>
                <td>${esc(p.amount)} грн</td>
                <td>${esc(p.lessons || "—")}</td>
                <td>${esc(p.comment)}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>`;
    }

    function balanceStatus(attended, paid) {
      if (paid === null || paid === undefined) return "—";
      if (paid > attended) return "оплачено";
      return paid === attended ? "нагадати" : "борг";
    }

    function locationBlock(rec, open) {
      const attRows = (rec.attendance || []).map(r => `
        <tr>
          <td>${esc(r.date)}</td>
          <td><span class="badge ${r.status === "Пропуск" ? "miss" : ""}"${r.status === "Був" || r.status === "Пропуск" ? "" : ' style="background:transparent;color:var(--muted);"'}>${esc(r.status)}</span></td>
        </tr>
      `).join("") || '<tr><td colspan="2" style="color:var(--muted);">Немає записів.</td></tr>';

      return `
        <div style="margin-top:24px;">
          <h3 style="margin:0;font-size:18px;">${esc(rec.location || "—")}</h3>
          <p style="margin:8px 0;">Статус: <strong>${esc(rec.active_status || "—")}</strong></p>
          <p style="margin:8px 0 12px;">Відвідано за місяцями: ${esc(monthlyText(rec.monthly_totals) || "—")}</p>
          <details ${open ? "open" : ""}>
            <summary class="date-summary">Відвідуваність за датами</summary>
            <div class="tbl-wrap">
              <table>
                <thead><tr><th>Дата</th><th>Статус</th></tr></thead>
                <tbody>${attRows}</tbody>
              </table>
            </div>
          </details>
        </div>`;
    }

    // Картки напрямів однієї дитини
    function studentCards(name) {
      const groups = new Map();
      records.filter(r => (r.student_name || data.student_name) === name).forEach(rec => {
        const key = rec.course || rec.sheet_name;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(rec);
      });

      return Array.from(groups.values()).map((recs, idx) => {
        const first = recs[0];
        const attended = first.attended_total ?? 0;
        const paid = first.paid_total;
        const status = balanceStatus(attended, paid);
        const known = paid !== null && paid !== undefined;
        const debt = known && paid < attended;

        return `
          <div class="card course-card" style="margin-bottom:20px;">
            <div class="course-head">
              <h2 style="margin:0;font-size:22px;">${esc(first.course || first.sheet_name)}</h2>
              <div class="pay-badge ${paymentClass(status)}">${status}</div>
            </div>
            <div class="stats">
              <div>Відвідано<strong>${esc(attended)}</strong></div>
              <div>Оплачено<strong>${esc(paid ?? "—")}</strong></div>
              <div>${debt ? "Борг, занять" : "Залишок, занять"}<strong>${known ? Math.abs(paid - attended) : "—"}</strong></div>
            </div>
            ${recs.map((rec, i) => locationBlock(rec, idx === 0 && i === 0)).join("")}
          </div>`;
      }).join("");
    }

    // Один рівень вкладок: діти, реквізити, історія оплат
    const tabs = [
      ...students.map(name => ({ title: name, html: studentCards(name) })),
      { title: "Реквізити", html: `<div class="card">${requisites()}</div>` },
      { title: "Історія оплат", html: `<div class="card">${history()}</div>` }
    ];

    const view = document.createElement("div");
    view.innerHTML = `
      <div role="tablist" style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px;">
        ${tabs.map((t, i) => `
          <button type="button" role="tab" data-tab="${i}" aria-selected="${i === 0}" class="btn ${i === 0 ? "" : "light"}">${esc(t.title)}</button>
        `).join("")}
      </div>
      ${tabs.map((t, i) => `<div role="tabpanel" data-panel="${i}" ${i === 0 ? "" : "hidden"}>${t.html}</div>`).join("")}
    `;
    view.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-tab]");
      if (!tab) return;
      view.querySelectorAll("[data-tab]").forEach(b => {
        const active = b === tab;
        b.classList.toggle("light", !active);
        b.setAttribute("aria-selected", String(active));
      });
      view.querySelectorAll("[data-panel]").forEach(panel => {
        panel.hidden = panel.dataset.panel !== tab.dataset.tab;
      });
    });
    container.appendChild(view);

    loginSection.classList.add("hidden");
    dashSection.classList.remove("hidden");
  }

  // Крок 1 — перевірка телефону
  phoneForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = document.getElementById("phone").value.trim();
    currentPhone = phone;
    const btn = document.getElementById("phone-btn");
    setBusy(btn, true);
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "checkPhone", phone })
      });
      const data = await res.json();

      if (!data.ok) {
        showStatus(data.error || "Помилка", true);
        return;
      }

      phoneForm.classList.add("hidden");
      backBtn.classList.remove("hidden");

      if (data.needSetPassword) {
        setPassForm.classList.remove("hidden");
        loginForm.classList.add("hidden");
      } else {
        loginForm.classList.remove("hidden");
        setPassForm.classList.add("hidden");
      }
    } catch (err) {
      console.error(err);
      showStatus("Помилка з'єднання: " + err.message, true);
    } finally {
      setBusy(btn, false);
    }
  });

  // Крок 2а — створення пароля
  setPassForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = document.getElementById("access-code").value.trim();
    const p1 = document.getElementById("new-password").value.trim();
    const p2 = document.getElementById("new-password2").value.trim();
    if (p1 !== p2) {
      showStatus("Паролі не збігаються", true);
      return;
    }
    if (p1.length < 6) {
      showStatus("Пароль має бути не коротший 6 символів", true);
      return;
    }

    const btn = document.getElementById("set-pass-btn");
    setBusy(btn, true);
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "setPassword", phone: currentPhone, password: p1, code })
      });
      const data = await res.json();
      if (data.ok) {
        renderDashboard(data);
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        setPassForm.reset();
        loginForm.reset();
      } else {
        showStatus(data.error || "Не вдалося створити пароль", true);
      }
    } catch (err) {
      console.error(err);
      showStatus("Помилка з'єднання: " + err.message, true);
    } finally {
      setBusy(btn, false);
    }
  });

  // Крок 2б — звичайний вхід
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("password").value.trim();
    const btn = document.getElementById("login-btn");
    setBusy(btn, true);
    showStatus("");

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "login", phone: currentPhone, password })
      });
      const data = await res.json();
      if (data.ok) {
        renderDashboard(data);
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        setPassForm.reset();
        loginForm.reset();
      } else {
        showStatus(data.error || "Невірний пароль", true);
      }
    } catch (err) {
      console.error(err);
      showStatus("Помилка з'єднання: " + err.message, true);
    } finally {
      setBusy(btn, false);
    }
  });

  // Назад до телефону
  backBtn.addEventListener("click", () => {
    setPassForm.classList.add("hidden");
    loginForm.classList.add("hidden");
    phoneForm.classList.remove("hidden");
    backBtn.classList.add("hidden");
    showStatus("");
    setPassForm.reset();
    loginForm.reset();
  });

  // Вийти
  document.getElementById("logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem("itexp_journal");
    dashSection.classList.add("hidden");
    loginSection.classList.remove("hidden");
    phoneForm.classList.remove("hidden");
    setPassForm.classList.add("hidden");
    loginForm.classList.add("hidden");
    backBtn.classList.add("hidden");
    phoneForm.reset();
    setPassForm.reset();
    loginForm.reset();
    currentPhone = "";
    showStatus("");
    document.getElementById("courses-container").innerHTML = "";
  });

  // Авто-вхід
  const saved = sessionStorage.getItem("itexp_journal");
  if (saved) {
    try { renderDashboard(JSON.parse(saved)); } catch (e) { sessionStorage.removeItem("itexp_journal"); }
  }
});
