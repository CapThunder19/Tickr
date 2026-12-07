import { ACTIONS_CORS_HEADERS, type ActionsJson } from "@solana/actions";

// Lets Blink clients unfurl tickr trader pages (/t/<wallet>) into Back/Fade
// buttons.
export function GET() {
  const body: ActionsJson = {
    rules: [
      { pathPattern: "/t/*", apiPath: "/api/actions/trader/*" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  };
  return Response.json(body, { headers: ACTIONS_CORS_HEADERS });
}

export const OPTIONS = GET;
