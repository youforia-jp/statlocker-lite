// Developer tool only. Read stored rows without triggering a Steam lookup.
import { pathToFileURL } from "node:url";

export async function checkMatch(id, request = fetch) {
    if (typeof id !== "string" || !/^[1-9]\d{5,9}$/.test(id) || Number(id) >= 4294967295) {
        throw Error("Expected one numeric match ID");
    }
    // Select no user names, account IDs or download URLs.
    const query = `{
        match_salts(where:{match_id:{eq:${id}}},limit:1){
            match_id created_at metadata_salt replay_salt
        }
        match_players(where:{match_id:{eq:${id}}},limit:32){match_id}
    }`;
    const response = await request("https://api.deadlock-api.com/v1/graphql", {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({query}),
        signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error("Storage check returned HTTP " + response.status);
    const {data, errors} = await response.json();
    if (errors?.length || !Array.isArray(data?.match_salts) || !Array.isArray(data?.match_players)
        || data.match_salts.length > 1
        || [...data.match_salts, ...data.match_players].some(row => String(row?.match_id) !== id)) {
        throw Error("Invalid storage response. No conclusion about match coverage.");
    }
    const row = data.match_salts[0];
    return {
        match: id,
        checkedUTC: new Date().toISOString(),
        saltsStoredUTC: row?.created_at ? new Date(row.created_at * 1000).toISOString() : null,
        metadataSalt: Number(row?.metadata_salt) > 0,
        replaySalt: Number(row?.replay_salt) > 0,
        playerRows: data.match_players.length,
        statlocker: "https://statlocker.gg/match/" + id + "/summary",
    };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        if (process.argv.length !== 3) throw Error("Usage: node probe/check-match.mjs <match ID>");
        console.log(JSON.stringify(await checkMatch(process.argv[2]), null, 2));
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
