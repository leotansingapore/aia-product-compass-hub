import { useParams, useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import First60DaysAssignments from "@/pages/learning-track/First60DaysAssignments";
import StudentProgressChecklist from "@/components/learning-track/StudentProgressChecklist";
import RecommendedOrder, { PreRnfTopCard, useRecommendedSteps } from "@/components/learning-track/RecommendedOrder";
import { GlobalSearchTrigger } from "@/components/GlobalSearch";
import { ContinueDrillingCard } from "@/components/dashboard/ContinueDrillingCard";

export default function PreRnfTrack() {
  return <PreRnfLearnerView />;
}

function PreRnfLearnerView() {
  const { itemId } = useParams<{ itemId?: string }>();
  const isDetailView = !!itemId;
  const steps = useRecommendedSteps();
  // The learner's last pick sticks (per device); ?view= in a link wins over it.
  const [searchParams, setSearchParams] = useSearchParams();
  const [savedView, setSavedView] = useLocalStorage<string>("pre-rnf-view", "recommended");
  const pick = (v: string | null) => (v === "checklist" || v === "recommended" ? v : null);
  const view = pick(searchParams.get("view")) ?? pick(savedView) ?? "recommended";
  const onViewChange = (v: string) => {
    setSavedView(v);
    setSearchParams((p) => { p.set("view", v); return p; }, { replace: true });
  };

  return (
    <div className="space-y-5" data-testid="pre-rnf-page">
      {/* The roadmap only belongs on the landing grid — when a single assignment
          is open we hand the whole surface to its detail view. The Recommended Order
          (one optimal interleaved path) leads; the Checklist (do things in any order,
          ticks itself) is the second view of the same progress. */}
      {!isDetailView && (
        <div className="max-w-4xl mx-auto px-3 sm:px-0 space-y-4">
          <PreRnfTopCard steps={steps} />
          {/* Learners land here, not on Home, so the drilling shortcut lives here too. */}
          <ContinueDrillingCard />
          <GlobalSearchTrigger variant="bar" />
          <Tabs value={view} onValueChange={onViewChange} className="space-y-4">
            <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-grid">
              <TabsTrigger value="recommended">Recommended order</TabsTrigger>
              <TabsTrigger value="checklist">Checklist</TabsTrigger>
            </TabsList>
            <TabsContent value="recommended">
              <RecommendedOrder steps={steps} />
            </TabsContent>
            <TabsContent value="checklist">
              <StudentProgressChecklist />
            </TabsContent>
          </Tabs>
        </div>
      )}
      <First60DaysAssignments />
    </div>
  );
}
