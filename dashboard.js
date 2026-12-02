const data = window.AKSTAR_CAMPAIGN;
const { totals, game, tagged } = data;
const numbers = new Intl.NumberFormat("ru-RU");
const decimals = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const rubles = new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
});
const shortDates = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
});
const longDates = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
});
const metrics = {
    receipts: { label: "Поступления", format: money, chart: value => `${decimals.format(value / 100000)} тыс. ₽` },
    paid: { label: "Оплаты", format: number, chart: number },
    visitors: { label: "ID посещения", format: number, chart: number },
};

function number(value) {
    return numbers.format(value);
}

function money(kopecks) {
    return rubles.format(kopecks / 100);
}

function share(value, total) {
    return new Intl.NumberFormat("ru-RU", {
        style: "percent",
        maximumFractionDigits: 1,
    }).format(value / total);
}

function date(value, format = shortDates) {
    return format.format(new Date(`${value}T12:00:00Z`)).replace(".", "");
}

function node(tag, name, content) {
    const element = document.createElement(tag);
    if (name) element.className = name;
    if (content !== undefined) element.textContent = content;
    return element;
}

function setNote(id, copy) {
    const element = document.getElementById(id);
    if (element) element.textContent = copy;
}

function cards(id, entries) {
    const container = document.getElementById(id);
    container.replaceChildren(...entries.map(([label, value, note]) => {
        const card = node("article", "metric-card");
        card.append(
            node("p", "metric-label", label),
            node("p", "metric-value", value),
            node("p", "metric-note", note),
        );
        return card;
    }));
}

function table(id, rows, highlight) {
    const body = document.querySelector(`#${id} tbody`);
    body.replaceChildren(...rows.map(([label, ...values], index) => {
        const row = node("tr", index === highlight ? "is-highlight" : "");
        const heading = node("th", "", label);
        heading.scope = "row";
        row.append(heading, ...values.map(value => node("td", "", value)));
        return row;
    }));
}

cards("summary", [
    ["Поступления", money(totals.receipts), `${money(totals.receiptsInCampaign)} за пять дней акции`],
    ["Оплачено заказов", number(totals.paid), `От ${number(totals.buyers)} покупателей по контактам`],
    ["Доля оплат", share(totals.paid, totals.orders), `${number(totals.orders)} заказов создано в GetCourse`],
    ["Средний чек", money(Math.round(totals.receipts / totals.paid)), `${number(totals.paidAfter)} заказа оплатили 1 декабря`],
]);

const chartButtons = document.querySelectorAll("button[data-metric]");
const chart = document.getElementById("daily-chart");

function dailyChart(key) {
    const metric = metrics[key];
    const max = Math.max(...data.daily.map(day => day[key]));
    const body = node("div", "chart-body");
    body.setAttribute("role", "list");
    const topDay = data.daily.find(day => day[key] === max);

    data.daily.forEach(day => {
        const column = node("div", "chart-column");
        column.setAttribute("role", "listitem");
        const bar = node("div", `chart-bar${day === topDay ? " is-highlight" : ""}`);
        bar.style.setProperty("--bar-height", `${(day[key] / max * 100).toFixed(2)}%`);
        const plot = node("div", "chart-plot");
        plot.append(bar);
        column.title = `${date(day.date, longDates)} · ${metric.format(day[key])}`;
        column.append(
            node("span", "chart-value", metric.chart(day[key])),
            plot,
            node("span", "chart-label", date(day.date)),
        );
        body.append(column);
    });

    chart.setAttribute("aria-label", `${metric.label} по дням`);
    chart.replaceChildren(body);
    for (const button of chartButtons) {
        button.setAttribute("aria-pressed", String(button.dataset.metric === key));
    }
}

for (const button of chartButtons) {
    button.addEventListener("click", () => dailyChart(button.dataset.metric));
}
dailyChart("receipts");

table("daily-table", data.daily.map(day => [
    date(day.date, longDates),
    number(day.visitors),
    number(day.opened),
    number(day.orders),
    number(day.paid),
    money(day.receipts),
]), data.daily.length - 1);
const lastDay = data.daily.at(-1);
setNote("daily-note", `${date(lastDay.date, longDates)} принесло ${share(lastDay.receipts, totals.receiptsInCampaign)} денег за время акции. После 18:00 поступило ${money(data.lastEvening.receipts)} по ${data.lastEvening.paid} заказам.`);

const stages = [
    ["Посетили лендинг", totals.visitors],
    ["Открыли карточку", totals.opened],
    ["Открыли форму покупки", totals.began],
    ["Отправили форму", totals.formVisitors],
    ["Создали заказ", totals.orderVisitors],
    ["Оплатили в период акции", totals.paidVisitorsInCampaign],
];
const funnel = document.getElementById("funnel");
funnel.replaceChildren(...stages.map(([label, value]) => {
    const row = node("div", "funnel-row");
    const text = node("div", "funnel-heading");
    text.append(node("span", "", label), node("span", "funnel-value", `${number(value)} · ${share(value, totals.visitors)}`));
    const track = node("div", "funnel-track");
    const bar = node("div", "funnel-bar");
    bar.style.width = `${value / totals.visitors * 100}%`;
    track.setAttribute("aria-hidden", "true");
    track.append(bar);
    row.append(text, track);
    return row;
}));
setNote("funnel-note", `${number(totals.visitors)} ID совершили ${number(totals.views)} просмотров страницы и ${number(totals.opens)} открытий карточек. После открытия карточки ${number(totals.sameProductCheckout)} ID начали оформлять тот же продукт. ${totals.withinTenMinutes} из ${totals.paid} оплат прошли в первые 10 минут после заказа.`);

const productFilter = document.getElementById("product-category");
const productSearch = document.getElementById("product-search");
const sortButtons = document.querySelectorAll("#products-table button[data-sort]");
const sort = { key: "receipts", direction: -1 };

function renderProducts() {
    const search = productSearch.value.trim().toLocaleLowerCase("ru");
    const rows = data.products.filter(product =>
        (productFilter.value === "all" || product.category === productFilter.value)
        && product.name.toLocaleLowerCase("ru").includes(search),
    );
    rows.sort((a, b) => sort.direction * (sort.key === "name"
        ? a.name.localeCompare(b.name, "ru")
        : a[sort.key] - b[sort.key]));

    table("products-table", rows.map(p => [
        p.name,
        number(p.opened),
        number(p.began),
        number(p.orders),
        number(p.paid),
        money(p.receipts),
    ]));
    if (!rows.length) {
        const empty = node("td", "empty-state", "По этому запросу ничего не найдено");
        empty.colSpan = 6;
        const row = node("tr");
        row.append(empty);
        document.querySelector("#products-table tbody").append(row);
    }
    setNote("product-count", `Показано ${rows.length} из ${data.products.length}`);
    for (const button of sortButtons) {
        const heading = button.closest("th");
        if (button.dataset.sort === sort.key) {
            heading.setAttribute("aria-sort", sort.direction === 1 ? "ascending" : "descending");
        } else {
            heading.removeAttribute("aria-sort");
        }
    }
}

for (const button of sortButtons) {
    button.addEventListener("click", () => {
        const key = button.dataset.sort;
        sort.direction = sort.key === key ? -sort.direction : key === "name" ? 1 : -1;
        sort.key = key;
        renderProducts();
    });
}
productSearch.addEventListener("input", renderProducts);
productFilter.addEventListener("change", renderProducts);
renderProducts();

const productById = id => data.products.find(product => product.id === id);
const fingerstyle = productById("fingerstyle-1").receipts + productById("fingerstyle-2").receipts;
const collection = productById("five-breakdowns");
const membership = productById("akstar-plus");
setNote("product-insights", `Две ступени фингерстайла дали ${share(fingerstyle, totals.receipts)} поступлений. «Сборник 5 разборов» открыли ${collection.opened} ID, оплат было ${collection.paid}. У «Акстар+» оплатили ${membership.paid} из ${membership.orders} заказов.`);

function showBuyerCohorts(report) {
    const { school, campaign } = report;
    const { segments, coverage, unmatched } = campaign;
    const scopeButtons = document.querySelectorAll("button[data-buyer-scope]");
    const definitions = [
        ["Новый профиль", segments.new, "Профиль появился 26–30 ноября"],
        ["В базе, первая оплата", segments.existing_first, "Профиль создан до акции, прежней полной оплаты в выгрузке нет"],
        ["В базе, повторная покупка", segments.existing_repeat, "Есть полная оплата до 26 ноября"],
    ];

    function renderSegments(scope) {
        const prefix = scope === "core" ? "core_" : "";
        const keys = ["buyers", "orders", "kopecks"].map(key => prefix + key);
        const firstBuyers = segments.new[keys[0]] + segments.existing_first[keys[0]];
        const allBuyers = firstBuyers + segments.existing_repeat[keys[0]] + segments.unknown[keys[0]];

        cards("buyer-kpis", definitions.map(([label, segment, note]) => [label, number(segment[keys[0]]), note]));
        const rows = definitions.map(([label, segment]) => [
            label, number(segment[keys[0]]), number(segment[keys[1]]), money(segment[keys[2]]),
        ]);
        if (segments.unknown[keys[0]]) {
            rows.push(["Сегмент не подтверждён", ...keys.map((key, index) => index === 2 ? money(segments.unknown[key]) : number(segments.unknown[key]))]);
        }
        if (unmatched[keys[1]]) {
            rows.push(["Заказы без совпадения с профилем", "—", number(unmatched[keys[1]]), money(unmatched[keys[2]])]);
        }
        table("buyer-table", rows);
        setNote("buyer-note", `${number(firstBuyers)} из ${number(allBuyers)} сопоставленных покупателей впервые оплатили заказ в GetCourse. Из них ${number(segments.existing_first[keys[0]])} уже были в базе до акции.`);
        for (const button of scopeButtons) {
            button.setAttribute("aria-pressed", String(button.dataset.buyerScope === scope));
        }
    }

    for (const button of scopeButtons) {
        button.addEventListener("click", () => renderSegments(button.dataset.buyerScope));
    }
    renderSegments("all");

    const baseItems = [
        ["Всего профилей в выгрузке", school.profiles.total],
        ["Созданы до 26 ноября", school.profiles.before],
        ["Созданы 26–30 ноября", school.profiles.during],
        ["До акции уже покупали", school.prior_purchase_split.prior],
        ["В базе до акции, без прежней оплаты", school.prior_purchase_split.without_prior],
    ];
    const base = document.getElementById("buyer-base-figures");
    base.replaceChildren(...baseItems.map(([label, value]) => {
        const item = node("div");
        item.append(node("dt", "", label), node("dd", "", number(value)));
        return item;
    }));

    table("buyer-signups-table", Object.entries(school.daily_new).map(([day, count]) => [
        date(day, longDates), number(count),
    ]));
    setNote("buyer-base-note", `С заказами лендинга совпали ${number(segments.new.buyers)} новых профилей из ${number(school.profiles.during)}, созданных в школе за дни акции. Ещё ${number(school.profiles.after)} профилей созданы после акции до выгрузки.`);
    const yearAgo = campaign.recency.before_365_days;
    if (yearAgo > 0) {
        setNote("buyer-status", `У ${number(yearAgo)} повторных покупателей последняя оплата до акции была более года назад.`);
    }
    const matching = coverage.matched_by_email_orders
        ? ` Связь для ${number(coverage.matched_by_email_orders)} заказа проверена по однозначному совпадению email.`
        : "";
    setNote("buyer-methodology", `Покупатели в этом блоке сгруппированы по ID профиля в GetCourse, поэтому число может отличаться от подсчёта по контактам лендинга. История учитывает завершённые платные заказы с датой оплаты ранее 26 ноября 00:00 МСК.${matching}`);
    document.getElementById("buyers").hidden = false;
}

if (data.buyerCohorts) showBuyerCohorts(data.buyerCohorts);

const players = game.knownAtCheckout;
const others = game.othersAtCheckout;
cards("game-kpis", [
    ["Покупатели из игры", number(game.players.buyers), `${game.players.buyers} из ${totals.buyers} покупателей зарегистрированы до оплаты`],
    ["Купили основные курсы", number(game.core.buyers), `${game.coreActive.buyers} играли или работали с уроками до оплаты`],
    ["Поступления от игроков", money(game.players.kopecks), `${share(game.players.kopecks, totals.receipts)} поступлений по заказам акции`],
    ["Оплата после заказа", share(players.purchased, players.contacts), `Среди участников игры · ${share(others.purchased, others.contacts)} у остальных`],
]);
table("game-table", [
    ["Зарегистрированы до оплаты", game.players],
    ["Есть игровая активность до оплаты", game.active],
    ["Купили основные курсы", game.core],
    ["Активные игроки, купившие курс", game.coreActive],
].map(([label, item]) => [label, number(item.buyers), number(item.orders), money(item.kopecks)]), 0);
setNote("game-note", `Первую ступень фингерстайла купили ${game.firstTier} игрока, вторую — ${game.secondTier}. Все восемь покупателей второй ступени были из игры, трое купили обе. ${game.buyersRegisteredBeforeCampaign} из ${number(game.registeredBeforeCampaign)} участников, зарегистрированных перед акцией, оплатили заказ.`);

table("sources-table", data.sources.map(source => [
    source.label,
    number(source.visitors),
    number(source.paid),
    money(source.receipts),
]), 0);
const unknown = data.sources[0];
setNote("source-note", `Источник первого визита неизвестен у ${share(unknown.visitors, totals.visitors)} ID. На них пришлось ${share(unknown.receipts, totals.receiptsInCampaign)} поступлений за время акции.`);
table("messages-table", data.messages.map(item => [
    date(item.date, longDates),
    item.campaign,
    `${number(item.accepted)} из ${number(item.planned)}`,
]));
setNote("message-note", `По меткам двух рассылок со ссылкой зафиксировали ${number(tagged.visitors)} ID, ${tagged.orders} заказов и ${tagged.paid} оплат на ${money(tagged.receipts)}. Среди игроков-покупателей у ${game.promoAccepted} мессенджер принял рассылку до оплаты. Данных о прочтении сообщений нет.`);

setNote("status-note", `${totals.pending} открытых заказов без оплаты на ${money(totals.pendingValue)} по номиналу. Ещё ${totals.canceled} заказов отменено, у ${totals.unreconciled} форм статус GetCourse остался неподтверждённым. За время акции получено ${totals.consultations} заявок на консультацию, из них ${totals.curator} на куратора.`);
