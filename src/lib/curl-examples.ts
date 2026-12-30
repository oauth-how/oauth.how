export const curlExamples = [
  {
    title: "Discover the endpoints",
    description:
      "Set ISSUER to the authorization server for your test app. Discovery is a public request.",
    code: String.raw`ISSUER='https://login.example'
DISCOVERY=$(curl --fail-with-body --silent --show-error \
  "$ISSUER/.well-known/openid-configuration")
printf '%s\n' "$DISCOVERY" | jq '{issuer, authorization_endpoint,
  token_endpoint, userinfo_endpoint, jwks_uri, token_endpoint_auth_methods_supported}'`,
  },
  {
    title: "Prepare the browser sign-in",
    description:
      "Use a confidential test client registered for client_secret_basic, an HTTPS callback you control, and permission to request these scopes. Open the printed URL in your browser to sign in and approve the request.",
    code: String.raw`CLIENT_ID='your-client-id'
REDIRECT_URI='https://client.example/callback'
AUTHORIZE_URL=$(printf '%s\n' "$DISCOVERY" | jq -er '.authorization_endpoint')
VERIFIER=$(openssl rand -hex 32)
CHALLENGE=$(printf '%s' "$VERIFIER" | openssl dgst -sha256 -binary \
  | openssl base64 -A | tr '+/' '-_' | tr -d '=')
STATE=$(openssl rand -hex 16)
NONCE=$(openssl rand -hex 16)

jq -nr --arg url "$AUTHORIZE_URL" --arg id "$CLIENT_ID" \
  --arg callback "$REDIRECT_URI" --arg challenge "$CHALLENGE" \
  --arg state "$STATE" --arg nonce "$NONCE" '
    $url + "?" + ({response_type: "code", client_id: $id,
      redirect_uri: $callback, scope: "openid profile email",
      state: $state, nonce: $nonce, code_challenge: $challenge,
      code_challenge_method: "S256"}
      | to_entries | map(.key + "=" + (.value | @uri)) | join("&"))'`,
  },
  {
    title: "Exchange the authorization code",
    description:
      "Compare the callback’s state with your original value. If it matches, enter the code from your callback. Use the same verifier and redirect URI. curl prompts for the client secret to build the Basic header. Use a fresh code for every exchange.",
    code: String.raw`printf 'Expected state: %s\n' "$STATE"
printf 'Code from your callback: '
IFS= read -rs CODE
printf '\n'
TOKEN_URL=$(printf '%s\n' "$DISCOVERY" | jq -er '.token_endpoint')

TOKEN_RESPONSE=$(curl --fail-with-body --silent --show-error --basic \
  --user "$CLIENT_ID" \
  --data-urlencode 'grant_type=authorization_code' \
  --data-urlencode "code=$CODE" \
  --data-urlencode "redirect_uri=$REDIRECT_URI" \
  --data-urlencode "code_verifier=$VERIFIER" \
  "$TOKEN_URL")
printf '%s\n' "$TOKEN_RESPONSE" | jq '
  if has("error") then {error}
  else {token_type, expires_in, scope,
    received_id_token: has("id_token"), received_access_token: has("access_token")}
  end'`,
  },
  {
    title: "Fetch the public signing keys",
    description:
      "Find a key whose kid matches the signed token’s header. Paste the key or the JWKS into the inspector to test an RS256 or ES256 signature.",
    code: String.raw`JWKS_URL=$(printf '%s\n' "$DISCOVERY" | jq -er '.jwks_uri')
curl --fail-with-body --silent --show-error "$JWKS_URL" | jq .`,
  },
  {
    title: "Call UserInfo",
    description:
      "The access token authorizes the request. Compare UserInfo’s sub with the subject from the verified ID token.",
    code: String.raw`USERINFO_URL=$(printf '%s\n' "$DISCOVERY" | jq -er '.userinfo_endpoint')
ACCESS_TOKEN=$(printf '%s\n' "$TOKEN_RESPONSE" | jq -er '.access_token') &&
  curl --fail-with-body --silent --show-error \
    --header "Authorization: Bearer $ACCESS_TOKEN" "$USERINFO_URL" | jq .`,
  },
];
