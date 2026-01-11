graph TD
    %% --- LAYER 1: CONFIGURATION ---
    subgraph "1. CONFIG & PERSONA"
    Config[Settings] -->|Persona| Persona[AI Persona: \n'Global Label Standard']
    Config -->|Schedule| Rules[Rules: Fri 19:00 / Daily 12:00]
    end

    %% --- JALUR A: VIDEO BARU (Production) ---
    subgraph "2A. NEW CONTENT (Batch Upload)"
    UserNew([User]) -->|Render & Name File| FilesNew[New Files]
    FilesNew -->|Upload Unlisted| ServerNew[YouTube Server]
    ServerNew -.->|Trigger: New Video| PathNew{Path: NEW}
    end

    %% --- JALUR B: VIDEO LAMA (Renovation) ---
    subgraph "2B. OLD LIBRARY (Retroactive)"
    UserOld([User]) -->|Click Button: \n'Optimize All Old Videos'| ScanLib[Fetcher]
    ScanLib -->|Fetch Public Videos| Existing[Existing Video List]
    Existing --> PathOld{Path: OLD}
    end

    %% --- LAYER 3: INTELLIGENCE ENGINE ---
    subgraph "3. AI PROCESSING CORE"
    %% Handling New Video (From Filename)
    PathNew -->|Parse Filename| ContextNew[Context: From Filename]
    
    %% Handling Old Video (From Existing Data)
    PathOld -->|Read Current Title/Desc| ContextOld[Context: From Old Metadata]
    ContextOld -->|AI Logic: \n'Re-interpret & Upgrade'| ContextNew
    
    %% Shared AI Process
    ContextNew & Persona --> AI_Engine[Global SEO Engine]
    AI_Engine -->|Generate| Meta[Global Title/Desc/Tags \n(10 Languages)]
    
    %% Specific Logic
    PathNew -->|Grouping & Linking| Bundle[New Bundle Logic]
    Bundle --> Linker[Interlinking System]
    end

    %% --- LAYER 4: SCHEDULING & QUEUE ---
    subgraph "4. QUEUE MANAGEMENT"
    %% New videos get Scheduled
    Linker --> Scheduler[Smart Calendar]
    Scheduler --> QueueNew[Queue: Scheduled Dates]
    
    %% Old videos get Immediate Update (Draft)
    Meta --> Filter{Source?}
    Filter -->|From Old| QueueOld[Queue: Immediate Update]
    Filter -->|From New| QueueNew
    end

    %% --- LAYER 5: CONTROL DASHBOARD ---
    subgraph "5. APPROVAL DASHBOARD"
    QueueNew & QueueOld --> Dashboard[Unified Dashboard]
    Dashboard -->|Tab 1: Calendar (New)| ReviewNew{Approve New?}
    Dashboard -->|Tab 2: Renovate (Old)| ReviewOld{Approve Old?}
    end

    %% --- LAYER 6: EXECUTION ---
    subgraph "6. EXECUTION API"
    ReviewNew -->|Deploy| ExeNew[Set Schedule & Publish]
    ReviewOld -->|Deploy| ExeOld[Update Metadata ONLY]
    
    ExeNew & ExeOld --> Finish([Channel Fully Optimized])
    end

    %% Styling
    style UserNew fill:#f9f,stroke:#333
    style UserOld fill:#ff9,stroke:#333
    style Dashboard fill:#bbf,stroke:#333,stroke-width:2px