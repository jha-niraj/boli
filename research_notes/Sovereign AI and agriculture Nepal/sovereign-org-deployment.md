# Sovereign / in-country AI deployment for Nepali organisations - research notes

Researched 2026-11-30. Every figure carries its date and source. "UNVERIFIED" = only a secondary source, or a source
whose text I could not read in full. Nothing here is legal advice; the primary Nepali-language texts must be read by a
Nepali lawyer before any compliance claim goes into sales material.

---

## 1. The essay: "Nepal Is Not a Prompt" (SAGEA)

Source: https://www.sagea.space/news/nepal-is-not-a-prompt - Simeon Deshar, Head of Communications, SAGEA Labs.
Published 2026-11-30 (today), filed under "Safety".

### Argument, faithfully
- **Thesis:** Nepal needs an *intelligence layer* built on its own data, with models that answer to that data. A
  chatbot is only the interface - "the front door, not the building". A Nepali-language chatbot on top of an imported
  model is a thin product: the intelligence is foreign, only the packaging is local.
- **The gap is context, not knowledge.** General models know Nepal "the way an encyclopedia does". Prompting cannot add
  facts the model never saw, and fine-tuning on Nepali text mostly improves fluency. Model quality is no longer the
  binding constraint; access to grounded local data is. Key line: "the scarce resource in Nepal is integration, not
  intelligence." And: "Whoever solves that owns the stack, and the model on top becomes a replaceable part."
- **Data exists but is scattered.** Department of Hydrology and Meteorology (weather, rivers), National Land Cover
  Monitoring System (satellite land change), BIPAD (disaster incidents) - different owners, formats, schedules,
  resolutions. Proposal: "ontology first" - model real objects (rivers, roads, wards, households, bridges), attach
  datasets to them, let people and models reason over the joined result.
- **Language.** 2021 census: 124 mother tongues; Nepali is the mother tongue of 44.86% and a second language for
  46.2%; 21 languages cover 95% of people, the other 103 share 5%; less formally educated people keep their mother
  tongue more. So: voice first, code-switching (Nepali + English + regional words) as the default case, data collected
  with consent and community involvement. Nepali is "the floor, not the ceiling".
- **Risk as the first problem.** Oct 2025 Ilam landslides: 37 dead after 334 mm of rain; district committees had
  listed 20+ vulnerable sites but, per the CDO, all but one failed site had not been rated high risk. Same storm: 25,000+
  displaced in Jhapa, one death, credited to loudspeaker/radio/siren warnings. "The forecast was not the problem. The
  resolution was." Floods can be forecast; landslides need slope-scale joins of rainfall, soil moisture, slope, land
  cover, drainage, failure history.
- **Unpriced disasters.** 32 major weather disasters 2015-2025 killed 2,042 people; only 5 have any economic damage
  estimate; annual cost estimates differ ~30x (about Rs 2.78 bn/yr vs about Rs 83 bn/yr household losses). A country
  that cannot price disasters cannot justify preventing them.
- **Sovereignty = engineering choices:** where data is stored, where models run, who can inspect or replace them.
  Banks, ministries and security agencies should not have to send citizen records to foreign APIs. The test: can the
  data owner run the system inside its own environment and *swap the model* without rebuilding everything above it?
  Adapting strong open models is fine; building from scratch is not required; but the data and deployment layers must
  stay under local control, and no single foreign vendor may be a point of failure for a national service. "Owning the
  stack so that you can choose the model is strategy."
- **Compute:** barely discussed - only that models should run on infrastructure the data owner controls.
- **Trust rules:** name the source of every answer; state confidence and flag thin/stale/missing data ("Silence about
  gaps is the most dangerous failure"; "Sounding sure is free, which is why it should never be mistaken for
  evidence"); named experts stay responsible for consequential decisions; test region by region (Kathmandu results
  prove nothing about a mountain municipality).
- **Proposal:** start with one river basin or one municipality where data can be joined, users identified and results
  checked against the next monsoon. Success = real decisions change (inspection reaches the right slope, a farmer
  plants differently, a bank prices a previously unpriceable risk).

### Read for Boli
The essay is close to Boli's open-models-only stance but puts the value in *data integration + deployment control*, not
in the model or the chat UI. It is also implicitly a positioning statement for SAGEA (enterprise systems, data layer).
It says nothing concrete about hardware, cost or staffing - that is the gap this note tries to fill.

### Who SAGEA is
- SAGEA Labs (P) Ltd., Itachhen, Bhaktapur. Self-description: "Building Frontier AI, Agents & Enterprise Systems".
  https://www.sagea.space (read 2026-11-30)
- Founded 2025 (TechBehemoths listing, https://techbehemoths.com/company/sagea). CEO / co-founder: Basab Jha
  (ICTFrame, https://ictframe.com/?p=116047). Other founders not found.
- Products listed on site: **Helios** (KYC / identity verification for regulated sectors - in production at Khalti for
  onboarding per their site), **Foundry** (train / align / evaluate custom models), **SAGEA Studio** (build and deploy
  apps and agents on SAGEA APIs), **Document AI** (structured extraction), **RUNE** (local-first spatial reasoning
  coding agent), **Cursus** (self-hostable ML run tracker), **GLUE** (Devanagari OCR effort).
- Models: SAGE line - "SAGE 2.4 Actus" (agentic, 32B per an arXiv card), "SAGE Celer 2.5 / 2.6" (general purpose,
  arXiv tech card https://arxiv.org/html/2604.14168v1), and Ratopati reported a 120B "Sage 2.5 Magnus" flagship
  (https://english.ratopati.com/story/59695 - spells the company "Segiya", link UNVERIFIED). Site claims open weights,
  reasoning, multilingual, edge deployment; no sizes on site.
- Claimed customers (their site): Khalti (Helios), "a leading public sector bank" (behaviour engine), "a private sector
  bank" (audit), Hasy Industries Vietnam (fault detection). Partners: VORCO (India expansion), IME Khalti MoU. No
  public pricing ("Contact sales").
- **Implication:** SAGEA is already selling into Nepali banks and positioning on sovereignty; it is the most direct
  local competitor (or partner) for an "AI inside your building" offer.

---

## 2. Law and policy: where data may live and be processed

### 2.1 Privacy Act, 2075 (2018) - Act No. 14 of 2075, authenticated 2075-06-02 (18 Sep 2018)
English text (Law Commission translation via ADB): https://lpr.adb.org/sites/default/files/resource/%5Bnid%5D/nepal-the-privacy-act-2075-2018-english.pdf
Official site: https://www.lawcommission.gov.np/content/12261/the-privacy-act-2075/
I read the full English text. Key clauses (my paraphrase):
- **s.3** Privacy of physical and mental condition is inviolable; bodily privacy can be breached without consent only
  for health examination, treatment or emergency relief.
- **s.12** Right to keep personal data confidential; consent needed to collect personal/family data; data collected by
  a public body or body corporate (definition includes banks, companies, cooperatives) may be used only for the purpose
  it was collected for. **s.12(4)** no one may give anyone else or publish, without consent, details of health
  examination, property/income, employment, family, biometrics, signature/e-signature, political affiliation, business
  transactions. Exceptions for courts / criminal investigation.
- **s.23** No one except an authorised official (or person they permit) may collect, store, protect, analyse, process
  or publish personal information; consent-based collection for study/research allowed with full purpose disclosure.
- **s.27** A *public body* must not process sensitive personal information (caste/ethnicity, political affiliation,
  religion, **physical or mental health**, sexual orientation, property) - except (a) in disease alleviation, public
  health, diagnosis, treatment, **management of a health institution** and health service by a licensed doctor or a
  health worker under one; (b) information the person published themselves.
- **s.29** Offences (including breaches of s.23 and s.27(1)): up to 3 years' imprisonment or fine up to Rs 30,000 or
  both; the state is plaintiff for several of these.
- **No data localisation or cross-border transfer clause.** The Act is silent on transfer abroad. (One law-firm site
  claims a "Section 27 cross-border transfer" rule - that is wrong; s.27 is the sensitive-information rule above.) No
  data protection authority exists.
- Individual Privacy Regulation, 2077 (2020) adds procedure; I did not read its text. DLA Piper overview:
  https://www.dlapiperdataprotection.com/index.html?c=NP&t=law ; Pioneer Law notes the Act is silent on cross-border
  collection/use: https://pioneerlaw.com/?p=974
- **Read for Boli:** the legal hook for "keep it in Nepal" is not a localisation mandate but *purpose limitation +
  consent + sensitive-data restrictions + criminal liability*. Sending patient records to a foreign API is a third-party
  disclosure under s.12(4) that needs consent; a hospital's compliance officer will prefer "never leaves our building".

### 2.2 Electronic Transactions Act, 2063 (2008)
- The parent act for most IT regulation; s.79 empowers the government to issue rules/directives - the Data Center and
  Cloud Directive 2081 was issued under it. Covers unauthorised access and confidentiality offences. I did not re-read
  the text for this note.
- **Replacement pending:** Information Technology and Cyber Security Bill 2080/2082. Reported as endorsed / passed in
  the House in Aug 2025 (https://myrepublica.nagariknetwork.com/news/bill-on-information-technology-and-cyber-security-endorsed-41-82.html ;
  https://radionepalonline.com/en/?p=414899 undated). Reported content: licensing, security audits and privacy
  standards for data-centre and cloud operators; basic rules on storage / use / destruction of personal information
  (https://ekantipur.com/business/2025/08/16/en/information-technology-bill-with-inadequate-and-impractical-provisions-37-59.html).
  **Final 2026 status UNVERIFIED** (parliament was dissolved after the Sept 2025 unrest and elections were held March
  2026 - whether the bill lapsed must be checked).

### 2.3 National Cyber Security Policy, 2080 (2023)
- Cabinet endorsed August 2023 (https://kathmandupost.com/science-technology/2023/08/17/government-s-cybersecurity-policy-raises-privacy-and-implementation-concerns).
  Security-first; proposed a National Cyber Security Centre; criticised by Article 19 for fragmentation risk
  (https://article19.org/resources/nepal-revise-cybersecurity-policy-to-avoid-further-internet-fragmentation).
- I found **no source quoting a localisation mandate** in the policy text. Treat any claim that it "requires data in
  Nepal" as UNVERIFIED. A 2025 Kathmandu Post column says Nepal still lacks "laws mandating data localisation"
  (https://kathmandupost.com/columns/2025/08/27/safeguarding-nepal-s-digital-future).

### 2.4 Data Center and Cloud Service (Operation and Management) Directive, 2081 (2025)
- Issued by MoCIT under ETA s.79; approved Magh 2081, published ~10 Feb 2025.
  Pradhan Law brief: https://pradhanlaw.com/publications/data-center-and-cloud-service-operation-and-management-directive-2081-2025-ad
  Pioneer Law brief (PDF): https://pioneerlaw.com/wp-content/uploads/2025/03/Data-Centre-and-Cloud-Services-Operation-and-Management-Directive-2081-–-Brief.pdf
  Ekantipur 2025-02-22: https://ekantipur.com/business/2025/02/22/en/listing-of-data-center-and-cloud-service-providers-is-mandatory-00-35.html
- Key points: every data-centre and cloud provider operating in Nepal must be **listed (enrolled) with the Department
  of Information Technology (DoIT)**; existing ones within 6 months; listing needs the location map of the facility,
  security and privacy policy, business-continuity plan. Tier rating certificate within 1 year of enrolment.
  **Data centres holding government data must be at least Tier 3.** Info-security standard certificate (DC and DR);
  cloud: info-security + IT service management certificates; annual security audit; compliance officer; incident
  reporting to DoIT and the Cyber Security Centre; 3-month CCTV retention; secure disk destruction. DoIT can cancel
  enrolment.
- **Government data:** non-security government agencies are to use the government's Integrated Data Management Center
  (IDMC / GIDC) - the briefs differ on exact wording ("store only government agency data in government data centers").
  Security agencies are exempt.
- **No general localisation rule for private-sector data** found in the briefs. Read the gazetted Nepali text before
  relying on this.
- Ncell was the first listed / certified provider (https://newbusinessage.com/article/ncell-becomes-first-nepali-company-listed-as-data-center-and-cloud-service-provider).
- **Read for Boli:** if Boli *hosts* customer models in a Nepali DC, Boli itself is arguably a "cloud service
  provider" and would need DoIT listing. If Boli only sells software/appliances installed on the customer's premises,
  the customer (or its colocation provider) carries the DC obligations. This is a real structuring decision.

### 2.5 National AI Policy, 2082 (2025)
- Cabinet approved 2025-08-11, announced 2025-08-14 (https://ekantipur.com/news/2025/08/14/en/cabinet-meeting-national-ai-policy-2082-approved-11-38.html ;
  https://kathmandupost.com/money/2025/08/16/nepal-rolls-out-ambitious-ai-policy ;
  https://thehimalayantimes.com/kathmandu/government-endorses-national-ai-policy).
- Reported content: National AI Centre under MoCIT; an AI regulatory council/body; AI Centres of Excellence in every
  province; a National AI Index; open data with legal safeguards; action item to build **national datasets** (item 9.23
  per a secondary blog, UNVERIFIED: https://cloudnepal.pages.dev/ai-policy-2082.html).
- **No data storage / localisation mandate found** in coverage. Full official text not retrieved.

### 2.6 Budget FY 2083/84 (speech 2026-05-29, Finance Minister Swarnim Wagle)
- "We will establish the country's first sovereign AI compute center in Syuchatar, Kathmandu"; buy "thousands" of AI
  processing units; subsidised compute for startups and AI entrepreneurs. No figure or date given.
  https://english.ratopati.com/story/64665/ai-computer-center-to-be-established-in-syuchatar-kathmandu ;
  https://www.nepalitelecom.com/2026/05/highlights-from-budget-speech-fy-2083-84-on-telecom-and-digital-priorities.html
- Also: Matribhumi Kosh fund to put part of reserves into strategic assets incl. an "AI factory"; 15 diaspora experts
  as fellows (https://kathmandupost.com/columns/2026/06/07/nepal-s-ai-budget-the-right-instinct-and-the-trap-inside-it -
  argues it should be inference-first, warns of Syuchatar seismic risk and winter power imports).
- Total budget Rs 21.24 kharba; IT and telecom Rs 5.93 arba. Data centres "conspicuously" missing from the speech.
- Experts doubt power supply and procedures: https://ekantipur.com/business/2026/05/29/en/governments-announcement-to-build-ai-factory-and-compute-center-experts-doubt-power-supply-and-working-procedures-26-09.html
- Political context: RSP won the March 2026 election and wants Nepal to export "AI and server processing time" instead
  of raw electricity within 5 years (https://www.thestar.com.my/aseanplus/aseanplus-news/2026/04/29/nepal-wants-to-become-a-data-centre-hub-it-has-no-rules-for-how).

### 2.7 Nepal Rastra Bank (banks, BFIs, payment firms)
- **IT Guidelines 2012** (still the base document I could find): banks must clarify the *jurisdiction* of their data
  and applicable regulations at the start of any outsourcing/offshoring; notes cloud/DC/DR hosting has no clear legal
  jurisdiction across borders. Coverage at the time read it as *permitting* offshore cloud with safeguards.
  https://nrb.org.np/bfr/it-guidelines-2012 ; https://www.sharesansar.com/newsdetail/nrb-brings-in-it-guidelines-for-banks
- **Payment directive amendment, March 2025:** payment service providers must store data only in data centres
  **registered with DoIT** (i.e. under the 2081 directive). Reported by Ekantipur 2025-03-07
  (https://ekantipur.com/business/2025/03/07/en/rastra-bank-has-introduced-a-new-arrangement-for-digital-payment-security-43-31.html)
  and ICTFrame; primary NRB text not read - UNVERIFIED wording. Effectively a localisation rule for PSPs, since only
  Nepali facilities are DoIT-listed.
- **NRB draft AI Guidelines, Dec 2025** (comments due Poush 15, ~end Dec 2025): applies to class A-D BFIs, NIBL, PSOs,
  PSPs. Board accountability; AI steering committee; tech-risk expertise in senior management; classify each AI system
  high-risk / non-high-risk before launch; board approval + notice to supervision dept when building in-house or using
  a third party; disclose AI use to customers; explainability; deepfake risk; annual AI report to NRB; third-party tools
  allowed for internal drafting/summaries.
  https://kathmandupost.com/money/2025/12/12/nepal-rastra-bank-drafts-ai-guideline-for-banks-and-digital-payment-firms ;
  https://ekantipur.com/business/2025/12/11/en/proposal-to-form-an-ai-steering-committee-in-financial-institutions-49-31.html ;
  https://nepsetrading.com/news/nepal-rastra-bank-publishes-draft-of-artificial-intelligence-guidelines-seeks-suggestions-by-poush-15
  **Final issuance not confirmed** as of 2026-11-30. A vendor blog claims the draft restricts cross-border processing
  (https://pdpspectra.com/blog/ai-banking-nepal-compliance-guide) - UNVERIFIED, mainstream coverage does not mention it.
- A "Risk Management Guidelines, 2026" reportedly asks banks to assess AI risk alongside credit/market risk - UNVERIFIED.

### 2.8 Health
- **Public Health Service Act, 2075 (2018)** - informed consent required for health services (written for prescribed
  treatments); Regulations 2077 (2020) list them. Confidentiality: a health institution must keep a person's health
  condition and treatment details confidential, disclosed only with written consent or court order - reported as s.14
  of the *bill* (https://thehimalayantimes.com/kathmandu/bill-requires-government-hospitals-to-have-their-own-pharmacies);
  enacted numbering/wording UNVERIFIED (the Law Commission PDF uses a legacy Nepali font that did not extract).
  Regs translation: https://extranet.who.int/ncdccs/Data/NPL_B3_S23_Public%20Health%20Service%20Regulation%202020%20-ENG%20Unofc%20translation-%20clean.pdf
- **Safe Motherhood and Reproductive Health Rights Act, 2075** - reproductive health service information stays
  confidential (s.4).
- **HMIS on DHIS2:** national HMIS since ~2014-2016, online reporting from 753 local levels by 2019
  (https://dhis2.org/climate/country-profiles/nepal/). Hosting location not confirmed (likely government DC - UNVERIFIED).
- **EMR rollouts:** WHO Nepal has handed over EMR systems to hospitals (APF Hospital 2025-07-04
  https://www.who.int/nepal/news/detail/04-07-2025-who-hands-over-electronic-medical-record-system-to-apf-hospital ;
  Gulmi Hospital 2025-02-18 https://www.who.int/nepal/news/detail/18-02-2025-gulmi-hospital-launches-electronic-medical-records-system ;
  Gandaki 2025-08-26). Patan Hospital fully digitised (system by D-Code), adding AI tools (date unclear).
- I found **no MoHP rule that patient data must stay in Nepal**, and no national EHR data-hosting standard. Not found is
  not the same as does not exist - ask MoHP / the Integrated Health Information Management Section.

### 2.9 Other regulators
- SEBON reportedly mandates data sovereignty for securities intermediaries - source is a weak blog
  (https://nepsetrading.com/blog/securing-the-bourse-sebon-mandates-data-sovereignty-and-stringent-cyber) - UNVERIFIED.
- NTA IT Policy 2080 (2023) exists (https://dig.watch/?p=228522); not reviewed.

### Bottom line on law (2026-11-30)
No general statute forces private data to stay in Nepal. Hard in-country rules found: (1) government (non-security)
data -> government DC / Tier 3+; (2) payment service providers -> DoIT-registered DCs (per press). Everything else is
consent, purpose limitation, sensitive-data limits with criminal penalties, regulator risk appetite (NRB AI draft:
board approval for third-party AI), and institutional preference. **The selling argument is risk and control, not a
legal mandate** - except for government and payments.

---

## 3. Data centres, GPUs, power, bandwidth

### Data centres
- **GIDC / IDMC** (Government Integrated Data Centre, Singhadurbar area, under National Information Technology
  Centre), set up 2011; DR site in **Hetauda** (KOICA-funded, US$4.6m, inaugurated 2019-05-14). Survived the Sept 2025
  unrest undamaged; one official said DR does not back up all data.
  https://kathmandupost.com/national/2025/09/16/nepal-s-digital-infrastructure-withstands-unrest-as-backup-systems-avert-major-collapse ;
  https://thehimalayantimes.com/nepal/disaster-recovery-centre-comes-into-operation-in-hetauda/
  No capacity or GPU figures found.
- **Ncell** - Tier III container-block DC in Nakkhu, Lalitpur; first DoIT-certified under the 2025 directive; DR in
  Pokhara and Hetauda; own feeder + diesel backup (The Star, 2026-04-29, link above).
- **NEA** (Nepal Electricity Authority) - own Tier-3 DC at Syuchatar, Kathmandu, DR being built in Butwal
  (https://datacenterdynamics.com/en/news/nepal-electricity-authority-launches-kathmandu-data-center).
- **DataHub** - DCs in Kathmandu and Butwal; launched **YetiCloud.AI** on 2026-07-03 with US-based Hosted AI: "Nepal's
  first sovereign AI Cloud", NVIDIA GPUs in Kathmandu, pay-as-you-go billed in NPR, LLM deploy/inference/training,
  object storage. Initial pool reportedly **12 GPUs** (RTX PRO 6000 Blackwell, H100, L40S; H200 later). No public
  prices found.
  https://www.nepalitelecom.com/yeticloud-ai-launched-nepal ; https://developingtelecoms.com/telecom-technology/telecom-cloud-virtualization/20498-datahub-and-hosted-ai-plan-ai-cloud-offering-in-nepal.html ;
  https://datacenterdynamics.com/en/news/datahub-launches-ai-cloud-in-nepal-in-partnership-with-hosted-ai/
- **Yotta (India) + BLC (Nepal)** JV for a DC outside Kathmandu with access to Yotta's Shakti Cloud
  (https://datacenterdynamics.com/en/news/indias-yotta-and-nepals-blc-to-build-data-center-outside-kathmandu) - date
  and status not confirmed.
- **Bichuten Data Vault** - announced May 2026 two DCs, 5 MW combined (via DCD tag page).
- **NAIDC** (Nepal AI Data Centre Cluster) - unveiled by Oorja World Inc at AI Summit Nepal (~April 2026); no capacity,
  GPU or date (https://www.b360nepal.com/detail/28249/tsn-hosts-ai-summit-nepal-2026-unveils-naidc-nepals-first-purpose-built-ai-compute-infrastructure-initiative).
- **WorldLink** colocation at Pulchowk, price "on request"; also Nepal Telecom (Huawei-built DC, ~US$3.5m, reported
  2025 - not verified). DataCenterMap lists ~9 DCs in Kathmandu.
- **Colocation prices: none public.** Only proxy: industrial electricity ~NPR 5/kWh (Inflect, Sept 2025,
  https://inflect.com/datacenters/nepal). Local VPS: NPR 1,100-15,000/month (Himalayan Host, Thulo listings).
- **Regulatory gap:** data centres are not in the Environment Protection Rules' EIA schedule; DoIT says community
  notification is outside its mandate (The Star 2026-04-29).

### Power
- Winter deficit: NEA expects domestic shortfall mid-Dec to mid-Apr 2027; India approved import of up to **350 MW**
  (2026-11-17), blocked during 5-8am and 5-9pm peaks; flood damage in the Bhote Koshi corridor took 431 MW off the grid.
  Peak-hour need 800-900 MW. Winter peak demand ~2,270-2,290 MW vs ~1,218 MW domestic winter generation.
  https://kathmandupost.com/money/2026/11/17/nepal-gets-india-s-approval-to-import-350mw-and-export-56mw ;
  https://ekantipur.com/business/2026/09/29/en/preparations-to-import-1154-mw-from-india-to-meet-electricity-demand-in-winter-01-38.html
- Implication: a hospital GPU box must assume grid interruptions and a UPS + generator; a 2-4 kW inference server is
  trivial load for an institution that already runs generators, but a national "AI factory" is not.

### International bandwidth
- Total international bandwidth ~1,342 Gbps (NTA, 2023; WorldLink 400, NDS 200, Subisu 180, NTC 175, Ncell 140, Vianet
  130 Gbps) (https://nepalitelecom.com/international-internet-bandwidth-isps-nepal). No 2026 NTA total found.
  Traffic peaked at 109 Gbps on the FIFA 2026 opener (https://www.nepalitelecom.com/2026/06/nepals-internet-traffic-peaked-109-gbps-during-fifa-world-cup-2026-opener.html).
  Almost all transit runs via India, some via China. Implication: cross-border latency and single-corridor risk are a
  legitimate argument for in-country inference; downloading model weights (tens of GB) is fine.

---

## 4. What an on-prem LLM deployment needs (modest organisation)

### Hardware tiers (USD, 2026 prices, all approximate; GPU prices rose sharply in 2026 on the GDDR7/HBM shortage)
| Tier | Example | Price seen | Date / source | Fits |
|---|---|---|---|---|
| Dev / tiny | NVIDIA DGX Spark (GB10, 128 GB unified) | $3,999 -> $4,699 (Feb 2026) -> reports of $6,950; 64 GB model $4,999 | https://forums.developer.nvidia.com/t/2-23-2026-price-change-announcement/361713 ; https://servethehome.com/nvidia-dgx-spark-64gb-launched-and-big-128gb-gb10-price-increases | Pilot, a 4B-30B model for a department, slow tokens |
| Workstation | RTX 5090 32 GB | MSRP $1,999; street ~$3,700 (Newegg FE) to $4,300+ (Amazon, Jul 2026); reports of $6k-9k (Oct 2026, UNVERIFIED) | https://wccftech.com/nvidia-geforce-rtx-5090-founders-edition-jumps-to-3695-usd-newegg-almost-double-msrp/amp/ ; https://www.guru3d.com/story/geforce-rtx-5090-street-prices-in-eu-now-exceed/ | Gemma-class 4B-27B quantised, a few dozen users. Consumer card, no ECC, weak for 24/7 server use |
| Pro workstation / server | RTX PRO 6000 Blackwell 96 GB | Launch $8,565; NVIDIA marketplace $13,250 (Jun 2026); reports of $16,000 later | https://www.tomshardware.com/pc-components/gpus/nvidia-raises-rtx-pro-6000-blackwell-gpu-pricing-to-usd13-250-55-percent-increase-over-msrp-in-a-years-time ; https://www.tweaktown.com/news/113098/nvidias-rtx-pro-6000-blackwell-gpu-price-almost-doubles-reaching-16-000/index.html | 30B-70B models, hundreds of users with vLLM. Sweet spot for a hospital or bank |
| Data-centre | L40S 48 GB | no 2026 figure found (~$10-12k older estimate, UNVERIFIED) | https://www.servethehome.com/nvidia-l40s-is-the-nvidia-h100-ai-alternative-with-a-big-benefit-supermicro/ | Like PRO 6000 but passive-cooled server card |
| Data-centre | H100 80 GB PCIe | $27k-40k observed range, no list price | https://www.trgdatacenters.com/resource/nvidia-h100-price ; https://intuitionlabs.ai/pdfs/data-center-gpu-prices.pdf | Overkill for one organisation's inference |
- Plus server chassis, CPU, 256-512 GB RAM, NVMe, UPS: roughly +$5-15k per box (my estimate, not sourced).
- **Import into Nepal:** no official rate found. A shipping-calculator site lists ~10% customs on HS 8473 parts
  (graphics cards) and 0% on some HS 8471 computer lines, plus 13% VAT on CIF (https://www.iwishbag.com/import-duty-nepal/computer-parts) -
  UNVERIFIED, check customs.gov.np tariff. Realistically servers come via Indian distributors (Dell/HPE/Supermicro
  partners) with lead times; budget a landed premium (my estimate 20-35% over US price, UNVERIFIED).
- **US export controls:** the AI Diffusion Rule (which had put most countries incl. Nepal in "Tier 2") was not enforced
  from May 2025 and formally rescinded by BIS's interim final rule of 2026-11-16 ("Addressing Remote Access to Advanced
  Semiconductors"). That rule adds Indonesia, Malaysia, Singapore, Thailand, Brazil to ~45 "Covered Countries" needing
  licences for advanced GPUs (ECCN 3A090.a), and needs licences for GPUs going to data centres giving significant
  compute (>12M aggregate TPP) to companies headquartered in China/D:5 countries.
  https://www.skadden.com/insights/publications/2026/11/ai-diffusion-2-bis-introduces-new-export-controls ;
  https://www.bis.gov/press-release/department-commerce-rescinds-biden-era-artificial-intelligence-diffusion-rule-strengthens-chip-related
  **Nepal is not named in the Skadden summary; whether it is among the ~45 Covered Countries is UNVERIFIED** - check
  the Federal Register list. RTX 5090 / PRO 6000 class cards are generally below the 3A090 thresholds (UNVERIFIED for
  PRO 6000); H100/H200 are covered. Practical point: a sovereign offer built on workstation-class cards avoids most of
  this.

### Software stack (all open source unless noted)
- Serving: **vLLM** (throughput, many users, OpenAI-compatible API), **llama.cpp / llama-server** (what Boli runs; GGUF,
  CPU+GPU, small boxes), **Ollama** (easy, single box), **SGLang**, Hugging Face **TGI**. **NVIDIA NIM** comes under
  **NVIDIA AI Enterprise**: list $4,500 per GPU per year, $13,500 / 3 yr, $18,000 / 5 yr, $22,500 perpetual + 5 yr
  support; EDU / Inception ~$1,125 / yr (secondary sources citing NVIDIA's licensing guide, ~Oct 2026:
  https://docs.nvidia.com/ai-enterprise/planning-resource/licensing-guide/latest/pricing.html ;
  https://gpusmith.com/articles/en/nvidia-ai-enterprise-licensing-tco). Not needed if using vLLM / llama.cpp.
- RAG: embeddings (Boli already uses bge-m3, multilingual incl. Nepali), vector store (pgvector / Qdrant), OCR for
  scanned Devanagari, chunking, citations back to source pages (matches the essay's "name the source" rule).
- Access control: SSO / LDAP / AD, per-department document permissions enforced at retrieval time (not in the prompt).
- Audit logs: every prompt, retrieved document ids, answer, user, timestamp, stored locally, tamper-evident; needed for
  NRB's draft AI guideline (annual report, explainability) and Privacy Act purpose limits.
- Air-gapped updates: signed bundles (model weights + containers) delivered by disk or one-way transfer; version pinning;
  rollback.
- Monitoring: GPU health, latency, a Nepali eval set re-run after every model swap.
- Staffing: customer side needs ~0.5-1 FTE IT admin who can restart services and swap disks; vendor side needs remote
  (or on-site) support, an MLOps engineer per ~10-20 sites, and a solutions person per active rollout (my estimates).

---

## 5. Comparable "sovereign / private AI" offerings and pricing

| Offer | What | Pricing model | Source |
|---|---|---|---|
| Cohere North + private deployment | Agent / search platform on-prem, VPC, air-gapped; "can run on as few as two GPUs" | Custom; third-party says five-figure annual licence with minimum commit (UNVERIFIED). Private deployments reportedly ~85% of Cohere revenue (Sacra, UNVERIFIED) | https://cohere.com/private-deployments ; https://techcrunch.com/2025/08/06/coheres-new-ai-agent-platform-north-promises-to-keep-enterprise-data-secure/ |
| Mistral AI enterprise / self-hosted | Self-hosted models + Le Chat Enterprise on-prem | Custom contract (AWS Marketplace self-hosted listing by contract term) | https://mistral.ai/it/pricing/enterprise-deployments/ |
| NVIDIA AI Enterprise / NIM | Software layer for any OEM server | Per GPU per year ($4,500 list) | above |
| Sarvam (India) - Chanakya | Air-gapped, on-prem vertical for defence / government / critical infra, launched 2026-03-29; state partnerships (Odisha MoU 2026-02-06, 50 MW hub); IBM and C-DAC partnerships; "Sarvam Circle" OEM programme | No public price | https://www.digit.in/news/general/indias-sarvam-ai-launches-chanakya-to-power-secure-air-gapped-ai-systems-all-you-need-to-know.html/amp/ ; https://www.sarvam.ai/blogs/partnerships-with-indian-states ; https://www.sarvam.ai/blogs/introducing-sarvam-circle |
| **Sarvam in Nepal** | **AIAI named Sarvam's Country Partner for Nepal (2026-07-19)** - training, pilots, universities, public institutions, businesses | Unknown | https://ekantipur.com/market/2026/07/19/en/aiai-sarvams-country-partner-for-nepal-44-36.html |
| BharatGen (India, govt-funded) | Sovereign multilingual models for Indian languages | Public programme | not researched further |
| SAGEA (Nepal) | Enterprise systems, KYC, document AI, own SAGE models, "sovereign" framing | Contact sales | sagea.space |
| YetiCloud.AI (Nepal) | In-country GPU cloud, NPR billing | Pay as you go, prices not public | above |
- **Pattern:** nobody publishes on-prem prices. The common shapes are (a) annual platform licence with minimum commit,
  (b) per-GPU per-year software licence, (c) hardware appliance + annual support/subscription, (d) per-seat for the
  end-user app on top. Government deals go through tenders (India: GeM).

---

## 6. Use cases with evidence in Nepal

- **Clinical notes from speech:** MyClinico - ambient doctor-patient listening that produces structured notes, "even in
  Nepali", launched at **Damak Children's Hospital** (Dr. Prakash Paudel, UMass Chan, ~2025). No independent evaluation.
  https://www.umassmed.edu/medicine/clinical-medicine/clinical-care-news/prakash-paudel-introduces-ai-tool-in-nepal-to-enhance-healthcare-delivery/
- **Imaging:** Second Eye's ChestGuru - 14 chest conditions from one X-ray, used at TUTH, Nepali interface (2025-12-11).
  https://kathmandupost.com/health/2025/12/11/nepali-ai-tool-detects-14-chest-ailments-through-a-single-x-ray
- **Cytology:** WiseYak AI-assisted cervical cytology (ASOCIO AI-in-healthcare award, Oct 2026), still in validation.
  https://thehimalayantimes.com/science-and-tech/nepali-ai-innovation-wins-asocio-ai-in-healthcare-award-2026
- **Call centres / voice:** WiseYak GSMA-funded multilingual (English, Nepali, Maithili) conversational AI with STT/TTS
  for banks and insurers. https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/digital-grantees-portfolio/wiseyak/
- **KYC / identity:** SAGEA Helios at Khalti (vendor claim). Citizenship-card Devanagari OCR research for banks and
  government (https://www.nepjol.info/index.php/pecj/article/view/93533).
- **Scanned documents / patra:** research only - structured extraction from Nepali scanned docs with layout transformers
  + LLMs (CHiPSAL 2025, https://preview.aclanthology.org/setup/2025.chipsal-1.13), Old Nepali HTR (ACL 2026,
  https://aclanthology.org/2026.acl-long.671/), handwritten Devanagari CER ~12.6% in one system. No ministry-scale
  deployment found. KU Info Lab digitising indigenous languages (2026-08-22,
  https://kathmandupost.com/science-technology/2026/08/22/ku-info-lab-leads-efforts-to-digitise-and-preserve-nepal-s-indigenous-languages).
- **Discharge summaries, mixed Nepali/English records:** no published Nepali deployment found. Nepal hospital records are
  mostly English medical text with Nepali patient-facing parts - a plausible first product (draft discharge summary in
  English + plain-Nepali patient instructions), but evidence is my inference, not a source.
- Gap: I found **no evidence** of any Nepali hospital or bank running an on-prem LLM in production as of 2026-11-30.

## 7. Model quality in Nepali (evidence)
- Romanized Nepali: Llama-3.1-8B, Mistral-7B, Qwen3-8B all fail zero-shot, converge after fine-tuning (BERTScore ~0.75)
  (arXiv 2604.14171, March 2026).
- NEPSEE sentiment: Qwen3.5-397B-A17B 0.867 macro-F1 (= IndicBERTv2); Qwen3.5-9B 0.790 (arXiv 2610.19190, Oct 2026).
- NeCCo cultural commonsense (CHiPSAL 2026): models handle geography, fail kinship and proverbs
  (https://aclanthology.org/2026.chipsal-1.15/).
- No public Gemma 4 Nepali benchmark found - Boli would need its own eval set (clinical, banking, patra registers).

## 8. Risks and objections
- **Cost:** a single PRO 6000 server is now ~$20-30k landed (estimate) after the 2026 price jump; GPU prices may fall
  or rise again; obsolescence in 3-4 years (Kathmandu Post column).
- **Maintenance:** most Nepali institutions lack MLOps staff; hardware failure with import lead times of weeks; who
  patches, who swaps models.
- **Quality:** small open models are weak on Nepali reasoning, proverbs, legal register; OCR of handwritten Devanagari
  is still error-prone; hallucination in clinical settings is a liability.
- **Electricity:** winter import dependence, peak-hour import bans, generator reliance; Syuchatar seismic risk.
- **Procurement:** government buys by tender, slow, price-driven; foreign-exchange approval for imports; LC process.
- **Competition:** SAGEA (local, bank customers), Sarvam via AIAI, YetiCloud (in-country cloud alternative to on-prem),
  global vendors via Indian SIs, and the state's own compute centre (could undercut or become a customer).
- **Legal uncertainty:** no localisation mandate means "sovereign" is a preference, not a requirement, for most private
  buyers; the IT and Cyber Security Bill could change that; the DC directive may make Boli a regulated cloud provider if
  it hosts.
- **Boli-specific:** owner rule is open models only - fits this direction; current infra is a Cloudflare + abroad GPU
  setup, so an in-country offer is a new operating model.

## 9. Things I could not verify (to do)
- Gazetted text of the DC and Cloud Directive 2081 (Nepali), NRB payment directive clause, NRB AI guideline final.
- Whether Nepal is a BIS "Covered Country" after 2026-11-16.
- Nepal customs tariff lines for GPUs/servers (customs.gov.np).
- YetiCloud.AI per-GPU-hour prices; colocation per-rack prices (ask DataHub, WorldLink, Ncell, NTC).
- Public Health Service Act s.14 enacted wording; MoHP health-data hosting rules.
- Status of the IT and Cyber Security Bill after the 2026 election.
