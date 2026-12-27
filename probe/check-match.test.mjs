import { test } from "node:test";
import assert from "node:assert/strict";
import { checkMatch } from "./check-match.mjs";

const id = "12345678";
const respond = data => async () => Response.json({data});

test("checks stored data only and returns presence, never the raw salt values", async () => {
    const result = await checkMatch(id, async (url, options) => {
        assert.equal(url, "https://api.deadlock-api.com/v1/graphql");
        assert.equal(options.method, "POST");
        const {query} = JSON.parse(options.body);
        assert.doesNotMatch(query, /mutation|account_id|user_id/);
        assert.equal(query.match(/eq:12345678/g).length, 2);
        return Response.json({data:{
            match_salts:[{match_id:12345678,created_at:1700000000,metadata_salt:54321234,replay_salt:null}],
            match_players:Array(12).fill({match_id:id}),
        }});
    });
    assert.equal(result.saltsStoredUTC, "2023-11-14T22:13:20.000Z");
    assert.equal(result.playerRows, 12);
    assert.equal(result.metadataSalt, true);
    assert.equal(result.replaySalt, false);
    assert.doesNotMatch(JSON.stringify(result), /54321234/);
    assert.equal(result.statlocker, "https://statlocker.gg/match/12345678/summary");
});

test("stored player rows and salt availability are independent", async () => {
    const empty = await checkMatch(id, respond({match_salts:[],match_players:[]}));
    assert.equal(empty.playerRows, 0);
    assert.equal(empty.saltsStoredUTC, null);
    const parsed = await checkMatch(id, respond({match_salts:[],match_players:[{match_id:id}]}));
    assert.equal(parsed.playerRows, 1);
    assert.equal(parsed.metadataSalt, false);
});

test("invalid IDs never result in a query", async () => {
    for (const invalid of [undefined, "100", "00000000", "4294967295", "12345678} query {", "12345678,12345679"]) {
        await assert.rejects(checkMatch(invalid, assert.fail), /numeric/);
    }
});

test("network errors, GraphQL failures and wrong matches cannot look like missing data", async () => {
    await assert.rejects(checkMatch(id, async () => new Response(null,{status:429})), /429/);
    await assert.rejects(checkMatch(id, async () => Response.json({errors:[{}]})), /Invalid/);
    await assert.rejects(checkMatch(id, respond({match_salts:[],match_players:null})), /Invalid/);
    await assert.rejects(checkMatch(id, respond({match_salts:[{match_id:12345679}],match_players:[]})), /Invalid/);
});
