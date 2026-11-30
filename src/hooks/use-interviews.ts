import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  answerInterview,
  getApplicationInterviews,
  getInterview,
  type InterviewAnswer,
  type WorkerInterview,
} from "@/lib/api/interview-controller";

const key = (id: string) => ["interview", id] as const;

export function useInterview(id: string | undefined) {
  return useQuery({
    queryKey: key(id ?? ""),
    queryFn: () => getInterview(id as string),
    enabled: Boolean(id),
  });
}

export function useApplicationInterviews(applicationId: string | undefined) {
  return useQuery({
    queryKey: ["interviews", "application", applicationId ?? ""],
    queryFn: () => getApplicationInterviews(applicationId as string),
    enabled: Boolean(applicationId),
  });
}

export function useAnswerInterview(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (v: { answer: InterviewAnswer; note?: string; slotId?: string }) =>
      answerInterview(id, v.answer, v.note, v.slotId),
    onSuccess: (data: WorkerInterview) => {
      queryClient.setQueryData(key(id), data);
      void queryClient.invalidateQueries({ queryKey: ["interviews", "application"] });
    },
  });
}
