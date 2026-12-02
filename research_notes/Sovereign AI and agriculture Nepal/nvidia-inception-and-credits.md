# NVIDIA Inception and startup credit programmes - notes for Boli

Researched 2026-11-30. Each figure lists its source and the date the source shows. "Unverified" means it comes from a
third party or a user report, not the vendor's own page. Programme terms change often, so check the live page before
you apply.

---

## 1. NVIDIA Inception

### Eligibility (official)
Sources: https://www.nvidia.com/en-us/startups/ and https://www.nvidia.com/en-eu/startups/faq (fetched 2026-11-30).
The US page was showing a "planned maintenance" banner that day.

- **Incorporation is required.** "Your company needs to be incorporated, and you'll need to provide the incorporation
  date when you apply." Unincorporated startups cannot apply.
- **At least one developer** ("Members must employ at least one developer", from the FAQ). The startups page instead
  says "actively operated by at least one founder".
- **A working website** is required.
- **The company must be under 10 years old.**
- **It needs a clear use case for NVIDIA technology.** It does not have to use NVIDIA GPUs or SDKs yet.
- **No revenue is required, and any funding stage can apply.** Funding status is asked because it decides fit for VC
  introductions.
- **Excluded:** consulting and outsourced development firms, crypto companies, **cloud service providers**, resellers
  and distributors, and public companies.
- **There are no fees, no equity, no deadlines and no cohorts.** Applications are open all year.
- **Countries:** the public FAQ lists no country restriction. NVIDIA's VC Alliance page excludes entities "based in or
  primarily operating from embargoed or restricted countries, including China, Belarus, Cuba, Iran, North Korea,
  Russia, and Syria" (https://www.nvidia.com/en-gb/startups/venture-capital/, fetched 2026-11-30). China has its own
  contact address (inception_cn@nvidia.com). **Nepal is not on any list we found, and a Nepali company was accepted in
  2025 (see section 1.6). So Nepal is eligible in practice.**
- **Export controls on hardware, as context:** BIS's interim final rule "Addressing Remote Access to Advanced
  Semiconductors" (released 2026-11-16) rescinds the AI Diffusion tiers. It adds licence requirements for Indonesia,
  Malaysia, Singapore, Thailand and Brazil, which brings the total to about 45 covered countries, and it controls
  >12M TPP compute serving companies headquartered in D:5 countries
  (https://www.skadden.com/insights/publications/2026/11/ai-diffusion-2-bis-introduces-new-export-controls). The
  article does not say whether Nepal is one of the ~45 covered countries. **This is unverified for Nepal.** It matters
  for buying data-centre GPUs, not for Inception membership. Check the EAR country groups before an on-prem GPU
  purchase.

### Unpublished rules and rejection patterns (user reports on NVIDIA's forum, unverified)
- **Two-contact rule.** The portal requires two distinct people, a developer and a business executive. Email support
  told a solo founder that "solo founders are not eligible", and a 6-month cooldown followed (2026-06-10,
  https://forums.developer.nvidia.com/t/inception-application-auto-blocked-published-faq-criteria-vs-unpublished-two-contact-rule-requesting-program-team-review/372806).
  A second solo founder was declined in July 2026 as "not currently the right fit", with a cooldown to 2027-01-21
  (https://forums.developer.nvidia.com/t/request-for-eligibility-review-inception-application-declined-solo-founder-two-contact-rule/380439).
  NVIDIA staff replied on 2026-08-17 that the forum is not monitored by the Inception team, that email is the only
  channel and that there is a backlog.
- **Instant automated declines happen.** Kaiki AI Technology, a "newly incorporated AI startup based in Kathmandu",
  got an instant automated decline. The moderator said to email inceptionprogram@nvidia.com, and the outcome is
  unknown (2026-03-17,
  https://forums.developer.nvidia.com/t/request-for-reconsideration-kaiki-ai-technology-kaiki-dev/363828).
- **An on-prem, air-gapped LLM startup was refused and asked why.** No answer was posted (2026-02-28,
  https://forums.developer.nvidia.com/t/request-for-clarification-on-inception-eligibility-for-on-prem-ai-infrastructure-startup/361948).
  This is relevant to Boli's sovereign on-prem plan.
- **Likely rejection triggers,** inferred from the above:
  - a single contact or solo founder
  - no incorporation or no date for it
  - a website on a free domain or one that does not work
  - a business email that does not match the domain
  - looking like a cloud provider, GPU reseller or consultancy
  - no pitch deck
  - a thin product description

### The application
- **Form:** https://programs.nvidia.com/phoenix/application. It asks for:
  - business and product details
  - the incorporation date
  - funding status
  - a **company pitch deck (required)**
  - two contacts, a developer and a business executive (from the forum reports above)
  - an AI/ML focus, plus mission, product, team and traction in the deck (thundercompute guide, updated 2026-10-01,
    https://thundercompute.com/blog/nvidia-inception-program-guide)
- **Review time:** NVIDIA does not publish one. The third-party estimate is "initial response within 2 to 4 weeks"
  (thundercompute, 2026-10-01, unverified). Forum users report long backlogs in 2026. A rejection carries a 6-month
  reapply cooldown (forum reports).
- **Contact:** inceptionprogram@nvidia.com.

### Benefits in 2026
- **Official (nvidia.com/startups, 2026-11-30):**
  - free cloud credits from NVIDIA and partners (no amounts given)
  - partner offers
  - preferred pricing on select NVIDIA hardware and software: a rebate off the supplier price, since NVIDIA does not
    sell directly
  - free self-paced DLI course codes and discounted instructor-led workshops
  - Inception Capital Connect and VC Alliance introductions ("subject to eligibility")
  - badges, co-marketing, events and introductions
  - no priority access to scarce GPUs
- **DGX Cloud Innovation Lab (official):**
  - a 60-day accelerator for *selected* members, run on DGX Cloud with NVIDIA expert support
  - apply in the portal after adding a product; reapply after 3 months
  - https://www.nvidia.com/en-us/data-center/dgx-cloud/innovation-lab/
- **DGX Cloud credits of "up to $100,000" for H100, and a 30% DGX Cloud discount (min 4 nodes / $75k):** these come
  from thundercompute (2026-10-01) and are **unverified**. Forum posts on 2026-11-24 report DGX Cloud and Innovation
  Lab benefits missing from the portal.
- **Free NIM API endpoints for prototyping:** thundercompute (unverified). NIM is not listed on NVIDIA's startups page.
  NVIDIA AI Enterprise is part of the hardware and software preferred pricing, according to reseller pi3g (2026-08-15,
  https://pi3g.com/?p=32042).
- **Hardware eligible for the discount** (pi3g list, Aug/Sep 2026; no percentage given):
  - DGX Spark and DGX Station GB300
  - RTX PRO 4500/5000/6000 Blackwell
  - L4 and L40S
  - H200 NVL
  - GH200, Jetson AGX Orin and Thor
  - DGX and HGX B200/B300
  - NVIDIA AI Enterprise subscriptions
- **AWS Activate via Inception:**
  - Members report tiers of $10K, $25K (Grow) and $100K (Scale). These are forum reports from 2024 to 2026
    (https://forums.developer.nvidia.com/t/nvidia-inception-x-aws-activate-four-months-in-still-no-answer-on-the-org-id-tier-mapping-question/371135).
  - Thundercompute says $25K for basic membership and $100K for advanced members, with a "$250k funding threshold
    inconsistently applied" (unverified).
  - Many October and November 2026 forum threads report AWS declining with "Provider has not confirmed your
    affiliation" or a missing Org ID (https://forums.developer.nvidia.com/tag/inception/592).
- **Lambda: $1,000 in on-demand GPU credits** for Inception members. One grant per company, valid 12 months, and
  Lambda approves each one. **This is only for users located in, and paying with a card from, a list of countries.
  Nepal and India are NOT on it** (AU, CA, CL, EU except LT, IS, IL, JP, NZ, NO, PR, SG, ZA, KR, CH, TW, TR, AE, UK,
  US). Source: https://lambda.com/nvidia-inception, fetched 2026-11-30. **So this benefit is not usable from Nepal.**
- **Nebius, Scaleway and other NVIDIA Cloud Partners** are named in third-party lists as offering credits or
  discounts. No amounts were found. Scaleway's page is https://www.scaleway.com/en/nvidia-inception/ (not fetched).
- **Countries without NVIDIA partners:** there is no official statement. Partner credit offers carry each partner's
  own country rules, and Lambda's excludes Nepal. Expect DLI codes, NVIDIA-run credits, VC intros and marketing to
  work; partner perks vary.
- **Membership size:** "more than 40,000 companies" as of June 2026 (thundercompute, unverified).

### Nepali startups in Inception
- **Mach24 Orbitals** (space-tech, rockets) was accepted in May 2025
  (https://english.onlinekhabar.com/mach24-joins-nvidia-inception-program.html, dated 2025-05-16).
- **Kaiki AI Technology** (Kathmandu) applied and was auto-declined in March 2026. The outcome after it appealed is
  unknown.
- No other confirmed Nepali members were found.

### What this means for Boli
1. Inception requires a registered company. In Nepal that means registering at the Office of Company Registrar (OCR)
   first and having the registration date.
2. Use two named people with distinct emails on the company domain (a developer and a business lead). Solo
   applications are blocked.
3. Have a live website on the company domain, and a pitch deck covering problem, product, Nepali-language models,
   team, traction and NVIDIA use.
4. **Frame Boli as an AI model and software company** (Nepali LLM apps, an API, agriculture assistant, on-prem
   sovereign deployments), not as a "GPU hosting / cloud provider". Cloud service providers are excluded.
5. State NVIDIA use honestly: llama.cpp on CUDA, plans for TensorRT-LLM, NIM or vLLM on NVIDIA GPUs, DGX Spark or
   RTX PRO for on-prem, and NeMo for fine-tuning.

---

## 2. Parallel programmes

### Google for Startups Cloud Program
Sources: https://cloud.google.com/startup/benefits?hl=en, https://cloud.google.com/startup/ai?hl=en and
https://cloud.google.com/startup/faq?hl=en (fetched 2026-11-30).

| Tier | Who qualifies | Credits |
|---|---|---|
| Start | A technology startup planning to seek VC soon, founded within 24 months, working MVP, no prior GCP credits beyond the trial | Up to $2,000 for one year, plus $200 Google Skills credits |
| Scale | Pre-Seed or Seed raised within 5 years, or Series A within 12 months; founded within 5 years | Up to $200,000 |
| Scale AI | Same as Scale, and the product is built on Vertex AI or Gemini | Up to $350,000: year 1 100% up to $250k, year 2 20% up to $100k more. The credits cover Gemma. |

- The FAQ says: "Most tiers ... require verifiable Pre-Seed to Series A funding, from a known investor."
- Grants, government programmes and friends-and-family money do not count for Scale (search summary of Google's page).
- **Nepal:** no country list was found on these pages. Unverified.
- **For Boli:** only Start ($2k) is realistic without a VC round.

### Microsoft for Startups (the "Founders Hub" name is retired)
Source: https://learn.microsoft.com/en-us/startups/changes-microsoft-for-startups (changes effective 2025-07-02,
updated 2026-04-14).

- **Without an investor:**
  - $1,000 in Azure credits for 90 days
  - another $4,000 for 180 days after business verification
  - must be new to Azure and in a country or region where the offer is available
- **With an investor:** referral from a Microsoft Investor Network member, usually starting at $100,000.
- **ISV Success:** $5k-$50k for B2B apps published to the Azure Marketplace. The company must be headquartered outside
  Microsoft's embargo list.
- The microsoft.com/startups page still says "up to $150K".
- **Nepal:** no country list was found. Forum posts report "not eligible for an Azure free account" blocks.
  Unverified.

### AWS Activate
Source: https://aws.amazon.com/startups/credits (fetched 2026-11-30).

- **Founders (self-funded):** starts at $1,000, up to $5,000 for selected applicants.
- **Portfolio:** up to $200,000. Needs an Org ID from an Activate Provider (VC, accelerator, or NVIDIA Inception).
- **Requirements:** pre-Series B, founded within 10 years, AWS account on a paid tier, and new to Activate or asking
  for more than before.
- **Nepal:** no country list was found. Unverified.
- **Via Inception:** see section 1, including the forum reports of the affiliation-confirmation failures in 2026.

### Cloudflare for Startups
Source: https://cloudflare.com/startup (fetched 2026-11-30).

| Tier | Who qualifies | Credits |
|---|---|---|
| Tier 3 | Bootstrapped or raised under $1M | $10k |
| Tier 2 | Raised under $5M from an affiliated partner | $100k |
| Tier 1 | Raised $5M or more from an affiliated partner | $350k |

- **Requirements:**
  - incorporated within 10 years
  - "funded within the last 12 months, up to Series B". It is unclear how this applies to bootstrapped companies.
  - a live website
  - a LinkedIn, X or GitHub presence
  - a business email on the company domain
  - for-profit, first-time applicant
- **Not eligible:** consultancies, agencies and resellers.
- **Exclusions:**
  - **Workers AI is not covered for new startups from Dec 1.**
  - AI Gateway is not covered.
  - Domains are not covered.
  - R2 is capped at $2,500 on Tier 3.
- Credits last 1 year.
- **Nepal:** no country restriction is stated.
- **For Boli:** Workers, R2 and Neon-adjacent hosting all run on Cloudflare, so the $10k would pay real bills.

### Modal
Source: https://modal.com/startups (fetched 2026-11-30).

- The free tier needs any VC from Modal's partner network, or more than $1M raised from any fund. Credits last 1 year
  and you must be new to Modal.
- Amounts are "thousands". Other Modal pages and third parties say $500-$25k or up to $50k. Unverified.
- **Not realistic for Boli now.**

### RunPod
Source: https://www.runpod.io/startup-program (fetched 2026-11-30).

| Tier | Who qualifies | Credits |
|---|---|---|
| Starter | Raised under $1M | $1K |
| Venture | Raised under $5M from a16z, Neo or SPC | $5K |
| Growth | Raised over $5M | +$10K or +$25K bonus on a $25K or $50K commit |

- **Requirements:** a domain email, a live website, a LinkedIn or social presence, a real AI product with GPU
  workloads, and new to RunPod. Credits last 1 year.
- **Nepal:** not mentioned.
- **For Boli:** Starter is realistic, and useful for GPU inference tests.

### Lambda
- **Research grant:** up to $5,000 in cloud credits for academic researchers, rolling
  (Business Wire 2024-12-09:
  https://businesswire.com/news/home/20241209358457/en/Lambda-Launches-Grant-for-AI-Researchers-Expands-Research-Program).
  It is aimed at academics, not startups.
- **Inception offer:** $1k, and Nepal is not in its country list (see section 1).
- **Not usable for Boli.**

### Hugging Face
- No official startup credit programme was found. Third-party sites mention free PRO via perk marketplaces
  (unverified). HF has community GPU grants for Spaces (ZeroGPU) on request, which suit a public Nepali demo Space.
  Unverified for 2026.

---

## 3. Open questions to confirm by email
- Does Inception treat a company that self-hosts models and sells API access and on-prem deployments as a "cloud
  service provider"? Ask inceptionprogram@nvidia.com before applying, because a rejection costs 6 months.
- Which partner credits (AWS, Nebius, Scaleway, DGX Cloud) can a Nepal-registered member claim?
- Are the Azure startup offer, Google Start tier and AWS Activate Founders available to a Nepal billing address? Check
  at sign-up.
