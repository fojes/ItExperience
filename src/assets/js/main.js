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
  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxxFhEaP-MxjAos6NyW3Wrr3u_SScPiJJSFrdbnCsX-HKXohLmWbAQP4aPOzj8P_aFsuQ/exec";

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

    function copyRow(label, value) {
      return `
        <p style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
          <span>${esc(label)}<br><strong style="overflow-wrap:anywhere;">${esc(value)}</strong></span>
          <button type="button" class="btn light" data-copy="${esc(value)}">Копіювати</button>
        </p>`;
    }

    function requisites() {
      return `
        <p><a class="btn" href="${PAY.link}" target="_blank" rel="noopener">Оплатити через monobank</a></p>
        ${students.map(name => copyRow("Призначення платежу", "Навчання, " + name)).join("")}
        ${copyRow("IBAN", PAY.iban)}
        ${copyRow("Отримувач", PAY.name)}
        ${copyRow("РНОКПП", PAY.tax)}
        ${copyRow("Або на картку", PAY.card)}
        <p>Після оплати надішліть квитанцію. Оплата з’явиться в історії після перевірки.</p>
        <p><a href="/pay.html">Тарифи та пільги</a></p>`;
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
      const total = all.reduce((sum, p) => sum + p.amount, 0);

      return `
        <p>Разом: <strong>${esc(total)} грн</strong></p>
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
            <summary style="cursor:pointer;font-weight:600;margin-bottom:10px;">Відвідуваність за датами</summary>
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
        const balance = paid === null || paid === undefined ? "" :
          paid >= attended ? "Залишок оплачених занять: " + (paid - attended)
            : "Неоплачених занять: " + (attended - paid);

        return `
          <div class="card course-card" style="margin-bottom:20px;">
            <div class="course-head">
              <h2 style="margin:0;font-size:22px;">${esc(first.course || first.sheet_name)}, ${esc(name)}</h2>
              <div class="pay-badge ${paymentClass(status)}">${status}</div>
            </div>
            <p style="margin:12px 0 0;">Відвідано: <strong>${esc(attended)}</strong> &nbsp; Оплачено: <strong>${esc(paid ?? "—")}</strong></p>
            <p style="margin:4px 0 0;">${esc(balance)}</p>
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
    btn.disabled = true;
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
      btn.disabled = false;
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
    btn.disabled = true;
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
      btn.disabled = false;
    }
  });

  // Крок 2б — звичайний вхід
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const password = document.getElementById("password").value.trim();
    const btn = document.getElementById("login-btn");
    btn.disabled = true;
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
      btn.disabled = false;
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
