var __defProp=Object.defineProperty;var __name=(target,value)=>__defProp(target,"name",{value,configurable:true});import{MASTER_PAGE_PATTERN_LIBRARY,MASTER_SECTION_LIBRARY,MASTER_ELEMENT_LIBRARY}from"../src/data/patternLibraryData";import{GoogleGenAI}from"@google/genai";let pagePatterns=[...MASTER_PAGE_PATTERN_LIBRARY];let sectionPatterns=[...MASTER_SECTION_LIBRARY];let elementDefinitions=[...MASTER_ELEMENT_LIBRARY];function isLikelyValidGeminiKey(k?: string | null): boolean { if (!k || typeof k !== 'string') return false; const t = k.trim(); return t.length > 20 && !t.includes('placeholder') && !t.includes('dummy') && t !== 'undefined' && t !== 'null'; } async function callGeminiForPage(prompt){const rawKey=process.env.GEMINI_API_KEY || process.env.API_KEY || '';if(!isLikelyValidGeminiKey(rawKey)){throw new Error("GEMINI_KEY_UNAVAILABLE")}const ai=new GoogleGenAI({apiKey:rawKey.trim(),httpOptions:{headers:{"User-Agent":"aistudio-build"}}});const response=await ai.models.generateContent({model:"gemini-4-hydrogen",contents:prompt,config:{responseMimeType:"application/json"}});if(response.text)return response.text;throw new Error("Gemini returned empty response for page architect.")}__name(callGeminiForPage,"callGeminiForPage");const PagePatternEngine={getPagePatterns(filter){let list=pagePatterns.filter(p=>p.status==="active");if(filter?.category&&filter.category!=="all"){list=list.filter(p=>p.category.toLowerCase()===filter.category.toLowerCase())}if(filter?.pageType&&filter.pageType!=="all"){list=list.filter(p=>p.pageType.toLowerCase()===filter.pageType.toLowerCase())}if(filter?.industry&&filter.industry!=="all"){list=list.filter(p=>p.industries.some(i=>i.toLowerCase().includes(filter.industry.toLowerCase())))}if(filter?.goal&&filter.goal!=="all"){list=list.filter(p=>p.goals.some(g=>g.toLowerCase().includes(filter.goal.toLowerCase())))}return list},getSectionPatterns(filter){let list=sectionPatterns.filter(s=>s.status==="active");if(filter?.sectionType&&filter.sectionType!=="all"){list=list.filter(s=>s.sectionType.toLowerCase()===filter.sectionType.toLowerCase())}if(filter?.pageType&&filter.pageType!=="all"){list=list.filter(s=>s.compatiblePageTypes.includes(filter.pageType)||s.compatiblePageTypes.includes("all"))}return list},getElementDefinitions(category){if(!category||category==="all")return elementDefinitions.filter(e=>e.status==="active");return elementDefinitions.filter(e=>e.status==="active"&&e.category===category)},async recommendPagePatterns(params){const availablePatterns=pagePatterns.filter(p=>p.status==="active");const availablePatternCatalog=availablePatterns.map(p=>({id:p.id,name:p.name,category:p.category,pageType:p.pageType,businessTypes:p.businessTypes,industries:p.industries,goals:p.goals,targetAudience:p.targetAudience,tags:p.tags,description:p.description}));const businessName=params.businessProfile?.businessName||params.blueprint?.brandName||"Modern Venture";const industry=params.businessProfile?.industry||params.blueprint?.industry||"Technology / SaaS";const audience=params.icp?.title||params.blueprint?.targetAudience||"B2B Customers";const usp=params.usp||params.blueprint?.usp||"AI-driven high-velocity automation";const goal=params.goal||params.blueprint?.primaryGoal||"conversion";const requestedPageType=params.pageType||"homepage";const prompt=`You are the Lead Conversion & Information Architect for NovaContent AI's Page Architect.
Evaluate this business profile and select the BEST matching Page Patterns from the AVAILABLE CATALOG ONLY.

BUSINESS CONTEXT:
- Brand Name: ${businessName}
- Industry: ${industry}
- Target Audience / ICP: ${audience}
- Unique Selling Proposition (USP): ${usp}
- Primary Website Goal: ${goal}
- Requested Page Type: ${requestedPageType}
- Brand Colors: ${JSON.stringify(params.brandKit?.colors||{primary:"#4f46e5",accent:"#06b6d4"})}

AVAILABLE MASTER PATTERN CATALOG:
${JSON.stringify(availablePatternCatalog,null,2)}

TASK:
1. Select 1 Primary Recommended Pattern ID (MUST be an exact ID from the catalog).
2. Select 2-3 Alternative Pattern IDs that are also compatible (MUST be exact IDs from the catalog).
3. Provide a clear conversion rationale explaining why this pattern matches the ICP, USP, and conversion goal.
4. Highlight key blueprint alignment points.

CRITICAL CONSTRAINT: Do NOT invent pattern IDs. Only select IDs that exist in the catalog above.

OUTPUT JSON FORMAT ONLY:
{
  "primaryPatternId": "exact_id_from_catalog",
  "alternativePatternIds": ["exact_id_1", "exact_id_2"],
  "rationale": "Compelling explanation of how this layout maximizes conversion for this specific niche",
  "blueprintAlignment": {
    "targetAudience": "${audience}",
    "usp": "${usp}",
    "conversionGoal": "${goal}",
    "brandStyle": "Modern, authoritative, conversion-focused"
  }
}`;try{const rawAi=await callGeminiForPage(prompt);const parsed=JSON.parse(rawAi.replace(/```json\n?|\n?```/g,"").trim());const primary=availablePatterns.find(p=>p.id===parsed.primaryPatternId)||availablePatterns[0];const alternatives=(parsed.alternativePatternIds||[]).map(altId=>availablePatterns.find(p=>p.id===altId)).filter(p=>!!p&&p.id!==primary.id);if(alternatives.length===0){availablePatterns.forEach(p=>{if(p.id!==primary.id&&alternatives.length<2){alternatives.push(p)}})}return{primaryRecommendedPattern:primary,alternativePatterns:alternatives,rationale:parsed.rationale||`Pattern optimized specifically for ${industry} and ${audience}.`,blueprintAlignment:parsed.blueprintAlignment||{targetAudience:audience,usp,conversionGoal:goal,brandStyle:"Modern Conversion"}}}catch(err: any){const msg=err?.message||"";if(!msg.includes("API key")&&!msg.includes("API_KEY")&&!msg.includes("GEMINI_KEY")){console.info("[PAGE PATTERN ENGINE] AI Recommendation fallback active.");}const matching=availablePatterns.find(p=>p.category.toLowerCase().includes(industry.toLowerCase())||p.pageType.toLowerCase()===requestedPageType.toLowerCase())||availablePatterns[0];const alts=availablePatterns.filter(p=>p.id!==matching.id).slice(0,2);return{primaryRecommendedPattern:matching,alternativePatterns:alts,rationale:`Selected based on high structural compatibility with ${industry} and ${goal} objectives.`,blueprintAlignment:{targetAudience:audience,usp,conversionGoal:goal,brandStyle:"Clean Pro"}}}},async generatePageFromPattern(params){const pattern=pagePatterns.find(p=>p.id===params.patternId)||pagePatterns[0];const brandName=params.businessProfile?.businessName||params.blueprint?.brandName||"Nova SaaS Pro";const industry=params.businessProfile?.industry||params.blueprint?.industry||"Technology";const audience=params.blueprint?.targetAudience||params.businessProfile?.targetAudience||"Modern Teams";const usp=params.blueprint?.usp||params.businessProfile?.usp||"All-in-one high-converting marketing platform";const primaryColor=params.brandKit?.colors?.primary||params.brandKit?.primaryColor||"#4f46e5";const accentColor=params.brandKit?.colors?.accent||params.brandKit?.accentColor||"#06b6d4";const sectionDefinitions=pattern.sections.map(secRef=>{const secPattern=sectionPatterns.find(s=>s.id===secRef.sectionPatternId)||sectionPatterns[0];return{ref:secRef,pattern:secPattern}});const copyPrompt=`You are the Direct-Response Conversion Copywriter & Website Architect for NovaContent AI.
Generate persuasive, production-ready website copywriting tailored to this specific business blueprint.

BUSINESS BLUEPRINT:
- Brand Name: ${brandName}
- Industry: ${industry}
- Target Audience: ${audience}
- Unique Value Proposition (USP): ${usp}
- Offer Details: ${params.blueprint?.offer||"Complete conversion acceleration stack"}
- Pain Points: ${params.blueprint?.painPoints||"Wasted hours on slow setups and low conversion rates"}
- Core Benefits: ${params.blueprint?.benefits||"10x faster deployment, automated growth, measurable ROI"}

SECTIONS TO POPULATE:
${JSON.stringify(sectionDefinitions.map((s,idx)=>({index:idx+1,sectionPatternId:s.pattern.id,sectionType:s.pattern.sectionType,variant:s.pattern.variant,slots:s.pattern.slots})),null,2)}

INSTRUCTIONS:
1. Return realistic, high-converting copy for each section slot.
2. big idea headline must be punchy, under 10 words, highlighting the core transformation.
3. Benefit cards must follow: Feature -> Bridge (so you can) -> Benefit.
4. FAQs must address real objections regarding onboarding time, results, and support.
5. Do NOT use placeholder text like "Lorem ipsum" or generic "Welcome to our website".

OUTPUT FORMAT JSON:
{
  "sectionsCopy": [
    {
      "sectionPatternId": "string",
      "headline": "string",
      "subheadline": "string",
      "badgeText": "string",
      "primaryCTAText": "string",
      "secondaryCTAText": "string",
      "items": [
        { "title": "string", "description": "string", "icon": "Zap", "metric": "string" }
      ],
      "reviews": [
        { "author": "string", "role": "string", "quote": "string", "rating": 5 }
      ],
      "faqs": [
        { "question": "string", "answer": "string" }
      ],
      "pricingTiers": [
        { "name": "string", "price": "$XX", "period": "/mo", "description": "string", "features": ["string"] }
      ]
    }
  ]
}`;let sectionsCopyMap={};try{const copyResponse=await callGeminiForPage(copyPrompt);const parsed=JSON.parse(copyResponse.replace(/```json\n?|\n?```/g,"").trim());if(Array.isArray(parsed.sectionsCopy)){parsed.sectionsCopy.forEach(item=>{sectionsCopyMap[item.sectionPatternId]=item})}}catch(e: any){const msg=e?.message||"";if(!msg.includes("API key")&&!msg.includes("API_KEY")&&!msg.includes("GEMINI_KEY")){console.info("[PAGE PATTERN ENGINE] Copywriting engine fallback active.");}}const structuredSections=sectionDefinitions.map((item,idx)=>{const secId=`sec_${Date.now()}_${idx}_${item.pattern.id.replace(/[^a-z0-9]/gi,"_")}`;const generatedCopy=sectionsCopyMap[item.pattern.id]||{};const defaultContent=item.pattern.defaultContent as Record<string,unknown>|undefined;const content={...item.pattern.defaultContent,headline:generatedCopy.headline||defaultContent?.headline||`${brandName} Solutions`,subheadline:generatedCopy.subheadline||defaultContent?.subheadline||usp,badgeText:generatedCopy.badgeText||defaultContent?.badgeText||"\u2728 TRANSFORM YOUR RESULTS",primaryCTAText:generatedCopy.primaryCTAText||defaultContent?.primaryCTAText||"Get Started Now",secondaryCTAText:generatedCopy.secondaryCTAText||defaultContent?.secondaryCTAText||"Learn More",items:generatedCopy.items||defaultContent?.items||[],reviews:generatedCopy.reviews||defaultContent?.reviews||[],faqs:generatedCopy.faqs||defaultContent?.faqs||[],pricingTiers:generatedCopy.pricingTiers||defaultContent?.pricingTiers||[]};const elements=item.pattern.elements.map((elRef,elIdx)=>{const elDef=elementDefinitions.find(e=>e.id===elRef.elementId)||elementDefinitions[0];return{id:`el_${secId}_${elIdx}`,elementDefinitionId:elDef.id,type:elDef.type,role:elRef.role,content:{...elDef.defaultProps,...elRef.role==="headline"?{text:content.headline}:{},...elRef.role==="subheadline"?{text:content.subheadline}:{},...elRef.role==="badge"?{text:content.badgeText}:{},...elRef.role==="primaryCTA"?{text:content.primaryCTAText}:{},...elRef.role==="secondaryCTA"?{text:content.secondaryCTAText}:{}},style:{...elDef.defaultStyle,...elRef.role==="primaryCTA"?{backgroundColor:primaryColor}:{}},locked:false}});return{id:secId,sectionPatternId:item.pattern.id,type:item.pattern.sectionType,variant:item.pattern.variant,order:item.ref.order,content,elements,settings:{background:idx%2===0?"default":"surface",paddingY:"normal",maxWidth:item.pattern.layout.maxWidth||"xl"},locked:false,sourcePatternId:pattern.id}});const pageInstance={id:`page_${Date.now()}_${Math.random().toString(36).substring(2,7)}`,businessId:params.businessProfile?.id||"default_business",sourcePatternId:pattern.id,pageType:pattern.pageType,name:pattern.name,slug:"/",isHomepage:true,seoTitle:`${brandName} \u2014 ${usp}`,seoDescription:`${brandName}: Next-generation digital platform designed for ${audience}.`,sections:structuredSections,status:"draft",version:1,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};return pageInstance},swapSectionPattern(params){const targetPattern=sectionPatterns.find(s=>s.id===params.targetSectionPatternId);if(!targetPattern){throw new Error(`Section pattern ${params.targetSectionPatternId} not found in library.`)}const mergedContent={...targetPattern.defaultContent,...params.currentSection.content};const newElements=targetPattern.elements.map((elRef,idx)=>{const elDef=elementDefinitions.find(e=>e.id===elRef.elementId)||elementDefinitions[0];return{id:`el_${params.currentSection.id}_swap_${idx}`,elementDefinitionId:elDef.id,type:elDef.type,role:elRef.role,content:{...elDef.defaultProps,...elRef.role==="headline"?{text:mergedContent.headline}:{},...elRef.role==="subheadline"?{text:mergedContent.subheadline}:{},...elRef.role==="badge"?{text:mergedContent.badgeText}:{},...elRef.role==="primaryCTA"?{text:mergedContent.primaryCTAText}:{}},style:elDef.defaultStyle,locked:false}});return{...params.currentSection,sectionPatternId:targetPattern.id,type:targetPattern.sectionType,variant:targetPattern.variant,content:mergedContent,elements:newElements,settings:{...params.currentSection.settings,maxWidth:targetPattern.layout.maxWidth||"xl"}}}};export{PagePatternEngine};
