(function () {
  'use strict';

  const api = window.TimeConverter;
  if (!api) {
    return;
  }

  const root = document.getElementById('time-converter');
  const sidebar = document.getElementById('time-converter-sidebar');
  const sidebarBody = document.querySelector('[data-role="sidebar-body"]');
  const toggleBtn = document.querySelector('[data-role="sidebar-toggle"]');
  const closeBtn = document.querySelector('[data-role="sidebar-close"]');
  const backdrop = document.querySelector('[data-role="sidebar-backdrop"]');
  if (!root || !sidebar || !sidebarBody || !toggleBtn || !closeBtn || !backdrop) {
    return;
  }

  const tabsEl = root.querySelector('[data-role="tabs"]');
  const fieldsEl = root.querySelector('[data-role="fields"]');
  const convertBtn = root.querySelector('[data-role="convert"]');
  const errorEl = root.querySelector('[data-role="error"]');
  const errorCloseBtn = root.querySelector('[data-role="error-close"]');

  const state = api.emptyFields();
  let current = api.TimeSys.TAI;

  function isOpen() {
    return sidebar.classList.contains('is-open');
  }

  function openSidebar() {
    sidebar.classList.add('is-open');
    sidebar.setAttribute('aria-hidden', 'false');
    toggleBtn.classList.add('is-open');
    toggleBtn.setAttribute('aria-expanded', 'true');
    backdrop.hidden = false;
    document.body.classList.add('tc-sidebar-open');
  }

  function closeSidebar() {
    sidebar.classList.remove('is-open');
    sidebar.setAttribute('aria-hidden', 'true');
    toggleBtn.classList.remove('is-open');
    toggleBtn.setAttribute('aria-expanded', 'false');
    backdrop.hidden = true;
    document.body.classList.remove('tc-sidebar-open');
    hideError();
  }

  function hideError() {
    errorEl.hidden = true;
  }

  function showError() {
    errorEl.hidden = false;
    errorCloseBtn.focus();
  }

  function renderTabs() {
    tabsEl.innerHTML = '';

    api.GUI_SYSTEMS.forEach(function (sys) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tc-tab' + (sys === current ? ' is-active' : '');
      button.textContent = sys;
      button.setAttribute('data-sys', sys);
      button.setAttribute('aria-pressed', sys === current ? 'true' : 'false');
      tabsEl.appendChild(button);
    });
  }

  function renderFields() {
    fieldsEl.innerHTML = '';
    const rows = state.fields[current];

    rows.forEach(function (row) {
      const wrap = document.createElement('label');
      wrap.className = 'tc-field';

      const label = document.createElement('span');
      label.className = 'tc-label';
      label.textContent = row.label;

      const input = document.createElement('input');
      input.className = 'tc-input browser-default';
      input.type = 'text';
      input.value = row.value;
      input.placeholder = row.hint;
      input.setAttribute('data-form', row.form);
      input.autocomplete = 'off';
      input.spellcheck = false;

      wrap.appendChild(label);
      wrap.appendChild(input);
      fieldsEl.appendChild(wrap);
    });
  }

  function syncCurrentInputs() {
    const rows = state.fields[current];
    const inputs = fieldsEl.querySelectorAll('.tc-input');

    for (let i = 0; i < rows.length; i += 1) {
      rows[i].value = inputs[i] ? inputs[i].value : '';
    }
  }

  function convert() {
    syncCurrentInputs();

    const rows = state.fields[current];
    let changedForm = null;
    let changedText = '';

    for (let i = 0; i < rows.length; i += 1) {
      const text = rows[i].value;
      if (text !== state.cache[current][rows[i].form]) {
        changedForm = rows[i].form;
        changedText = text;
        break;
      }
    }

    let time;

    try {
      if (!changedForm || changedText.trim() === '') {
        time = api.Time.now(api.TimeSys.UTC);
      } else {
        time = api.parseField(current, changedForm, changedText);
      }
    } catch (err) {
      showError();
      return;
    }

    hideError();
    const converted = api.convertAll(time);

    api.GUI_SYSTEMS.forEach(function (sys) {
      state.fields[sys].forEach(function (row) {
        const text = converted[sys][row.form];
        row.value = text;
        state.cache[sys][row.form] = text;
      });
    });

    renderFields();
  }

  toggleBtn.addEventListener('click', function () {
    if (isOpen()) {
      closeSidebar();
    } else {
      openSidebar();
    }
  });

  closeBtn.addEventListener('click', closeSidebar);
  backdrop.addEventListener('click', closeSidebar);

  tabsEl.addEventListener('click', function (event) {
    const button = event.target.closest('[data-sys]');
    if (!button) {
      return;
    }

    syncCurrentInputs();
    current = button.getAttribute('data-sys');
    renderTabs();
    renderFields();
    sidebarBody.scrollTop = 0;
  });

  fieldsEl.addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      event.preventDefault();
      convert();
    }
  });

  convertBtn.addEventListener('click', convert);
  errorCloseBtn.addEventListener('click', hideError);
  errorEl.addEventListener('click', function (event) {
    if (event.target === errorEl) {
      hideError();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') {
      return;
    }

    if (!errorEl.hidden) {
      hideError();
      return;
    }

    if (isOpen()) {
      closeSidebar();
    }
  });

  renderTabs();
  renderFields();

  if (window.OPEN_TIME_CONVERTER) {
    openSidebar();
  }
})();
