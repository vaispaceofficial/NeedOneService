BEGIN;

ALTER TABLE public.professional_subscriptions
    DROP CONSTRAINT IF EXISTS professional_subscriptions_plan_name_check;

ALTER TABLE public.professional_subscriptions
    ADD CONSTRAINT professional_subscriptions_plan_name_check
    CHECK (plan_name IN ('Free Trial', 'Basic', 'Exclusive', 'Premium'));

CREATE UNIQUE INDEX IF NOT EXISTS professional_one_free_trial_idx
    ON public.professional_subscriptions (professional_id)
    WHERE plan_name = 'Free Trial';

COMMIT;
