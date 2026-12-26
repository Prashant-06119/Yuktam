# YUKTAM AI • Windows quick start

## 1. Pehle offline try karo

1. ZIP ko **Extract All** karo. Fresh folder use karo. Old .env aur founder.sqlite ko overwrite mat karo. Private project ko shared ya synced folder se bahar rakho.
2. Node.js 24+ installed hai toh **START-WINDOWS.cmd** double-click karo. Ye missing .env ki blank copy banata hai. Koi npm install, Python ya Docker required nahi hai.
3. Chrome mein http://127.0.0.1:4178 open karo. Terminal khula rehne do. **Try the blueprint → Café orders → Continue in Founder** se same idea workspace mein aayega. Audience bharo. Seedha **Open Founder** bhi use kar sakte ho. Studio aur Founder ke liye localhost server use karo, index.html pe double-click se poori site nahi chalegi.
4. **Try Life Pilot** → **Run workflow** → chaar roles ke results review karo → **Approve & draft page** → **Build template app** → **Download app HTML**. File browser mein open karke record add karo.
5. Sirf offline workspace dekhne ke liye YUKTAM-Founder.html bhi double-click kar sakte ho. Is file mein cloud services aur 3D homepage nahi hain.

Offline mode rules, templates aur calculations use karta hai. AI model call nahi karta. Sample costs imaginary hain.

## 2. Apne AI providers connect karo

Stop karne ke liye Ctrl+C. VS Code mein project ka same folder open karo. Agar launcher use nahi kiya hai toh PowerShell mein ye command run karo.

    if (!(Test-Path .env)) { Copy-Item .env.example .env }
    notepad .env

Minimum ek provider ka API key **aur** uska exact model ID bharo, jaise NVIDIA_API_KEY aur NVIDIA_MODEL. Key ko chat, GitHub, screenshots ya public files mein mat daalo. Blank settings disabled rahengi.

- Key save karne ke baad available IDs ke liye **npm run models** run kar sakte ho. Ye list request bhejta hai, prompts nahi. JSON chat support, quota aur pricing dashboard se verify karo.
- Gemini, Groq, NVIDIA, OpenRouter mein se jitne providers enable karoge, fallback ke through un sabko data mil sakta hai. Ollama ke liye OLLAMA_MODEL mein locally installed tag use karo. Chhote models JSON consistently follow na kar paayein.
- Tavily ke liye TAVILY_API_KEY bharo. Search har run ke liye alag opt-in hai.

## 3. Supabase connect karo

1. Apne project mein email/password provider enable karo. Auth URL settings mein local testing ke liye Site URL http://127.0.0.1:4178/founder rakho. Existing production project ki settings bina review change mat karo.
2. SQL Editor mein **supabase/schema.sql** ka poora content ek baar run karo. Ye yuktam_runs table aur owner policies banata hai. Purane projects/agent_runs tables untouched rahenge.
3. .env mein SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY aur SUPABASE_SECRET_KEY tino set karo. URL ka format https://PROJECTREF.supabase.co hai. Database password yahan use mat karo. Secret server par hi rehta hai.
4. Project folder mein run karo.

       npm run doctor
       npm run check:connections
       npm test
       npm start

   **check:connections** selected provider ke model catalog aur Supabase settings aur table ko read-only check karta hai. API keys sirf unke respective services ko jaati hain. Is check se model response, database write aur email delivery verify nahi hote. Agar catalog available nahi hai toh provider dashboard se model ID match karo.

5. **Open Founder → Sign in → Create account**. Email confirm karo agar required ho. Sign in ke baad **Model settings → Enable model calls** select karo. Tavily checkbox zaroorat ho toh tick karo. Sirf non-sensitive sample input se **Run with model** test karo.
6. Review ke baad **Approve & draft page** aur phir **Run developer agent**. History mein synced status check karo. Dusre browser se same account open karke History check karo. Agar account ya model buttons nahi dikhte, check karo ki URL /founder hai aur .env save karne ke baad server restart kiya tha.

## 4. Optional integrations

- Docker band hone par bhi normal prototype export chalega. Extra local JS generation and tests ke liye README ka Code Lab section dekho.
- Razorpay ka alag test account, plan aur webhook chahiye. Ye five AI keys se enable nahi hota. Real charges disabled hain.
- Hosted setup ke liye DEPLOYMENT.md dekho. Existing Framer ya live site automatically update nahi hogi.

**Troubleshooting** — PowerShell mein npm script policy error aaye toh npm.cmd start use karo. Port busy ho toh .env mein PORT change karke server restart karo. Login expiry par sign in again. Search fail ho toh result mein warning dikhegi. Model 401/403 par key access, 404 par model ID aur 429 par quota check karo. Service rate ke hisaab se usage charge ho sakta hai.
