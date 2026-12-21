import { NextResponse, type NextRequest } from "next/server";
// The deployment template is a build artifact. Requests for it follow the
// same missing-page flow as any other unknown reference.
export function proxy(req: NextRequest) {
  return NextResponse.rewrite(new URL("/missing-gemstone-page", req.url));
}
export const config = {
  matcher: [
    "/collection/listing-template",
    "/collection/demo-template",
    "/collection/catalogue-template",
  ],
};
