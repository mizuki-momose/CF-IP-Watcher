const CF_API_TOKEN = process.env.CF_API_TOKEN;
const CF_ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
const CF_LIST_ID = process.env.CF_LIST_ID;
const SITE_NAME = process.env.SITE_NAME || "default";
const CHECK_INTERVAL = parseInt(process.env.CHECK_INTERVAL || "300", 10);

if (!CF_API_TOKEN || !CF_ACCOUNT_ID || !CF_LIST_ID) {
    const timestamp = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
    console.error(`[ERROR] (${timestamp}) CF_API_TOKEN, CF_ACCOUNT_ID, CF_LIST_ID は必須です`);
    process.exit(1);
}

async function getPublicIP() {
    const resp = await fetch("https://api.ipify.org?format=text");
    return (await resp.text()).trim();
}

async function getListItems() {
    const resp = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/gateway/lists/${CF_LIST_ID}`,
        { headers: { "Authorization": `Bearer ${CF_API_TOKEN}` } }
    );
    const data = await resp.json();
    if (!data.success) throw new Error(JSON.stringify(data.errors || data.messages));
    return data.result.items || [];
}

async function patchList(removeIps, newIp) {
    const timestamp = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
    const body = {
        append: [{ value: newIp, description: `${SITE_NAME} (${timestamp})` }],
        remove: removeIps
    };

    const resp = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/gateway/lists/${CF_LIST_ID}`,
        {
            method: "PATCH",
            headers: {
                "Authorization": `Bearer ${CF_API_TOKEN}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        }
    );

    const data = await resp.json();
    if (!data.success) throw new Error(JSON.stringify(data.errors || data.messages));
    console.log(`[INFO] (${timestamp}) IP変更検出 (${SITE_NAME}): ${removeIps.length ? removeIps.join(", ") : "初回"} -> ${newIp}`);
}

async function main() {
    while (true) {
        try {
            const ip = await getPublicIP();

            // 既存リスト取得
            const items = await getListItems();

            // SITE_NAME の description を持つアイテムを抽出
            const toRemove = items
                .filter(item => item.description && item.description.includes(SITE_NAME))
                .map(item => item.value);

            // もし IP が変わった or 初回なら PATCH
            if (toRemove.length === 0 || !toRemove.includes(ip)) {
                await patchList(toRemove, ip);
            } else {
                const timestamp = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
                console.log(`[INFO] (${timestamp}) IP変更なし (${SITE_NAME}): ${ip}`);
            }
        } catch (err) {
            const timestamp = new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
            console.error(`[ERROR] (${timestamp}) Cloudflare更新失敗:`, err);
        }

        await new Promise(r => setTimeout(r, CHECK_INTERVAL * 1000));
    }
}

main();

