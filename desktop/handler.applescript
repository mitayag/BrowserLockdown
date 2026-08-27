on open location theURL
    try
        set theResult to (do shell script "'/Users/marlontayag/Library/Application Support/Herd/config/nvm/versions/node/v22.22.2/bin/node' '/Users/marlontayag/Applications/BrowserLockdownAgent.app/Contents/Resources/readiness-agent.mjs' " & quoted form of theURL)
        display dialog theResult with title "BrowserLockdown Device Check" buttons {"OK"} default button 1
    on error errMsg
        display dialog errMsg with title "BrowserLockdown Device Check" buttons {"OK"} default button 1 with icon stop
    end try
end open location
