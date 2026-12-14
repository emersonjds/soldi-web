import type { User } from "@/entities/user/session";

export const appEntryHref = (user: User) => (user.onboarded ? "/mes" : "/onboarding");
