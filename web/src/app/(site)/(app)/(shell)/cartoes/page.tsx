"use client";

import NotFound from "@/app/not-found";
import { useFeature } from "@/entities/user/session";
import { Cards } from "@/widgets/cards/cards";

const CartoesPage = () => (useFeature("cards") ? <Cards /> : <NotFound />);

export default CartoesPage;
