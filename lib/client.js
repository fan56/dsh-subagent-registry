window.__ModuleLoader__.load({id:"@aiwayds/dsh-subagent-registry",factory:(require)=>{const __PRESETS_CSS__="/* src/client/AgentSwitchStrip.module.css */\n.AgentSwitchStrip_strip {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: flex-start;\n  gap: 10px 14px;\n  padding-top: 12px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n  min-width: 0;\n}\n.AgentSwitchStrip_strip[data-saving=true] {\n  opacity: 0.72;\n}\n.AgentSwitchStrip_field {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 118px;\n  flex: 0 1 auto;\n}\n.AgentSwitchStrip_field[data-overridden=true] .AgentSwitchStrip_label {\n  color: var(--dsw-alias-brand-primary);\n}\n.AgentSwitchStrip_label {\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n}\n.AgentSwitchStrip_toggle {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-height: 30px;\n  font-size: 12px;\n  color: var(--dsw-alias-label-primary);\n  cursor: pointer;\n}\n.AgentSwitchStrip_toggle input {\n  margin: 0;\n  cursor: pointer;\n}\n.AgentSwitchStrip_toggle:has(input:disabled) {\n  cursor: not-allowed;\n  opacity: 0.5;\n}\n.AgentSwitchStrip_control {\n  box-sizing: border-box;\n  min-width: 0;\n  width: 100%;\n  min-height: 30px;\n  padding: 4px 8px;\n  font: inherit;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-md);\n}\n.AgentSwitchStrip_control:hover:not(:disabled) {\n  border-color: var(--dsw-alias-border-l4);\n}\n.AgentSwitchStrip_control:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: 2px;\n}\n.AgentSwitchStrip_control:disabled {\n  opacity: 0.5;\n  cursor: not-allowed;\n}\n.AgentSwitchStrip_customToggle {\n  align-self: flex-end;\n  margin-bottom: 4px;\n  padding: 0;\n  background: none;\n  border: none;\n  font: inherit;\n  font-size: 11px;\n  color: var(--dsw-alias-brand-primary);\n  cursor: pointer;\n  text-decoration: underline;\n}\n.AgentSwitchStrip_customToggle:disabled {\n  opacity: 0.5;\n  cursor: not-allowed;\n}\n.AgentSwitchStrip_overridden {\n  font-size: 11px;\n  line-height: 14px;\n  color: var(--dsw-alias-brand-primary);\n  font-weight: 500;\n}\n.AgentSwitchStrip_follow {\n  font-size: 11px;\n  line-height: 14px;\n  color: var(--dsw-alias-label-tertiary);\n}\n.AgentSwitchStrip_hint {\n  flex: 1 1 100%;\n  margin: 0;\n  font-size: 11px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-tertiary);\n}\n.AgentSwitchStrip_error {\n  flex: 1 1 100%;\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-state-error-primary);\n}\n.AgentSwitchStrip_notice {\n  flex: 1 1 100%;\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-state-warn-primary);\n}\n.AgentSwitchStrip_scope {\n  flex: 1 1 100%;\n  margin: 0;\n  font-size: 11px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-tertiary);\n}\n@media (max-width: 640px) {\n  .AgentSwitchStrip_field {\n    flex: 1 1 140px;\n  }\n  .AgentSwitchStrip_strip {\n    gap: 8px 10px;\n  }\n}\n\n/* src/client/PresetsPage.module.css */\n.PresetsPage_page {\n  box-sizing: border-box;\n  height: 100%;\n  min-width: 0;\n  overflow: auto;\n  padding: 28px clamp(16px, 4vw, 48px) 48px;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n}\n.PresetsPage_content {\n  width: 100%;\n  max-width: 880px;\n  margin-inline: auto;\n  display: flex;\n  flex-direction: column;\n  gap: 24px;\n}\n.PresetsPage_header {\n  display: flex;\n  justify-content: space-between;\n  align-items: flex-start;\n  gap: 16px;\n}\n.PresetsPage_headingGroup {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 8px;\n}\n.PresetsPage_title {\n  margin: 0;\n  font-size: 20px;\n  line-height: 1.4;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n.PresetsPage_title:focus {\n  outline: none;\n}\n.PresetsPage_actions,\n.PresetsPage_rowActions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n.PresetsPage_action {\n  min-height: 32px;\n  height: 32px;\n  padding: 0 12px;\n  font-size: 13px;\n  border-radius: var(--dsw-radius-md);\n  white-space: nowrap;\n  transition: all 0.15s ease;\n}\n.PresetsPage_action:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: 2px;\n}\n.PresetsPage_directory {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 12px 16px;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: var(--dsw-radius-md);\n}\n.PresetsPage_directoryHeader {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n.PresetsPage_directoryIcon {\n  flex: none;\n  color: var(--dsw-alias-brand-primary);\n  opacity: 0.9;\n}\n.PresetsPage_directoryPath {\n  margin: 0;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Monaco,\n    Consolas,\n    monospace;\n  font-size: 12.5px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n.PresetsPage_hint,\n.PresetsPage_status {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n.PresetsPage_list {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n.PresetsPage_card,\n.PresetsPage_row {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding: 18px 20px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: var(--dsw-radius-lg, 12px);\n  background: var(--dsw-alias-bg-layer-1);\n  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);\n  transition:\n    border-color 0.18s ease,\n    background-color 0.18s ease,\n    box-shadow 0.18s ease,\n    transform 0.18s ease;\n}\n.PresetsPage_card:hover,\n.PresetsPage_row:hover {\n  border-color: var(--dsw-alias-border-l3);\n  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.04);\n  transform: translateY(-1px);\n}\n.PresetsPage_card[data-state=error],\n.PresetsPage_row[data-state=error] {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 2%, var(--dsw-alias-bg-layer-1));\n}\n.PresetsPage_card[data-state=error]:hover,\n.PresetsPage_row[data-state=error]:hover {\n  border-color: var(--dsw-alias-state-error-primary);\n}\n.PresetsPage_cardHeader {\n  display: flex;\n  align-items: flex-start;\n  justify-content: space-between;\n  gap: 16px;\n  min-width: 0;\n}\n.PresetsPage_cardIdentity {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  min-width: 0;\n  flex: 1;\n}\n.PresetsPage_avatar {\n  flex: none;\n  width: 38px;\n  height: 38px;\n  border-radius: var(--dsw-radius-md, 8px);\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-2));\n  color: var(--dsw-alias-brand-primary);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);\n  font-size: 15px;\n  font-weight: 600;\n  user-select: none;\n  transition: transform 0.18s ease;\n}\n.PresetsPage_card:hover .PresetsPage_avatar,\n.PresetsPage_row:hover .PresetsPage_avatar {\n  transform: scale(1.05);\n}\n.PresetsPage_avatarError {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, var(--dsw-alias-bg-layer-2));\n  color: var(--dsw-alias-state-error-primary);\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, transparent);\n}\n.PresetsPage_avatarIcon {\n  width: 18px;\n  height: 18px;\n}\n.PresetsPage_titleArea {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n  flex: 1;\n}\n.PresetsPage_titleRow,\n.PresetsPage_rowHeading {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.PresetsPage_cardTitle,\n.PresetsPage_rowTitle {\n  margin: 0;\n  font-size: 15px;\n  line-height: 1.4;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n  overflow-wrap: anywhere;\n}\n.PresetsPage_filePill,\n.PresetsPage_identifier {\n  margin: 0;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Monaco,\n    Consolas,\n    monospace;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n  background: var(--dsw-alias-bg-layer-2);\n  padding: 1px 7px;\n  border-radius: var(--dsw-radius-sm, 4px);\n  border: 1px solid var(--dsw-alias-border-l1);\n  white-space: nowrap;\n}\n.PresetsPage_statusBadge,\n.PresetsPage_badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  border-radius: 999px;\n  padding: 1px 8px;\n  font-size: 11px;\n  line-height: 16px;\n  font-weight: 500;\n  white-space: nowrap;\n}\n.PresetsPage_statusDot {\n  width: 6px;\n  height: 6px;\n  border-radius: 50%;\n}\n.PresetsPage_statusBadge[data-status=ready] {\n  color: var(--dsw-alias-state-success-primary);\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent);\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-success-primary) 25%, transparent);\n}\n.PresetsPage_statusBadge[data-status=ready] .PresetsPage_statusDot {\n  background: var(--dsw-alias-state-success-primary);\n}\n.PresetsPage_statusBadge[data-status=error] {\n  color: var(--dsw-alias-state-error-primary);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 25%, transparent);\n}\n.PresetsPage_statusBadge[data-status=error] .PresetsPage_statusDot {\n  background: var(--dsw-alias-state-error-primary);\n}\n.PresetsPage_statusBadge[data-status=unstructured] {\n  color: var(--dsw-alias-state-warn-primary);\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent);\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 25%, transparent);\n}\n.PresetsPage_statusBadge[data-status=unstructured] .PresetsPage_statusDot {\n  background: var(--dsw-alias-state-warn-primary);\n}\n.PresetsPage_cardActions,\n.PresetsPage_rowActions {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n}\n.PresetsPage_danger {\n  color: var(--dsw-alias-label-secondary);\n}\n.PresetsPage_danger:hover:not(:disabled) {\n  color: var(--dsw-alias-state-error-primary) !important;\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent) !important;\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 30%, transparent) !important;\n}\n.PresetsPage_danger:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-alias-state-error-primary);\n  outline-offset: 2px;\n}\n.PresetsPage_cardBody,\n.PresetsPage_rowContent {\n  min-width: 0;\n}\n.PresetsPage_description {\n  margin: 0;\n  font-size: 13.5px;\n  line-height: 1.6;\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n  white-space: pre-wrap;\n}\n.PresetsPage_description[data-empty=true] {\n  color: var(--dsw-alias-label-tertiary);\n  font-style: italic;\n}\n.PresetsPage_cardErrorBox {\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 10px 12px;\n  border-radius: var(--dsw-radius-md, 6px);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1));\n  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 22%, transparent);\n}\n.PresetsPage_cardErrorHeader {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  font-size: 12px;\n  font-weight: 600;\n  color: var(--dsw-alias-state-error-primary);\n}\n.PresetsPage_cardErrorText {\n  margin: 0;\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Monaco,\n    Consolas,\n    monospace;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-state-error-primary);\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n.PresetsPage_unstructuredNotice {\n  margin: 6px 0 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-state-warn-primary);\n}\n.PresetsPage_cardMeta {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n  padding-top: 10px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.PresetsPage_metaChip {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  height: 24px;\n  padding: 0 9px;\n  border-radius: 999px;\n  font-size: 12px;\n  line-height: 18px;\n  background: var(--dsw-alias-bg-layer-2);\n  border: 1px solid var(--dsw-alias-border-l1);\n  color: var(--dsw-alias-label-secondary);\n  transition: all 0.15s ease;\n}\n.PresetsPage_chipIcon {\n  flex: none;\n  opacity: 0.8;\n}\n.PresetsPage_chipLabel {\n  opacity: 0.85;\n}\n.PresetsPage_chipValue {\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n.PresetsPage_metaChip[data-kind=model] {\n  background: color-mix(in srgb, var(--dsw-alias-label-primary) 3%, var(--dsw-alias-bg-layer-2));\n}\n.PresetsPage_metaChip[data-kind=thinking] {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 5%, var(--dsw-alias-bg-layer-2));\n  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent);\n}\n.PresetsPage_metaChip[data-kind=thinking] .PresetsPage_chipIcon {\n  color: var(--dsw-alias-brand-primary);\n  opacity: 1;\n}\n.PresetsPage_metaChip[data-kind=thinking] .PresetsPage_chipLabel {\n  color: var(--dsw-alias-brand-primary);\n  font-weight: 500;\n}\n.PresetsPage_metaChip[data-kind=thinking][data-active=true] {\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);\n  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, transparent);\n  color: var(--dsw-alias-brand-primary);\n}\n.PresetsPage_metaChip[data-kind=thinking][data-active=true] .PresetsPage_chipValue {\n  color: var(--dsw-alias-brand-primary);\n  font-weight: 600;\n}\n.PresetsPage_metaChip[data-kind=thinking][data-level=off] {\n  opacity: 0.65;\n  background: var(--dsw-alias-bg-layer-2);\n  border-color: var(--dsw-alias-border-l1);\n}\n.PresetsPage_metaChip[data-kind=thinking][data-level=off] .PresetsPage_chipIcon,\n.PresetsPage_metaChip[data-kind=thinking][data-level=off] .PresetsPage_chipLabel,\n.PresetsPage_metaChip[data-kind=thinking][data-level=off] .PresetsPage_chipValue {\n  color: var(--dsw-alias-label-tertiary);\n}\n.PresetsPage_metaChip[data-kind=background] {\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 8%, var(--dsw-alias-bg-layer-2));\n  border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent);\n  color: var(--dsw-alias-state-business-primary);\n}\n.PresetsPage_metaChip[data-kind=background] .PresetsPage_chipIcon,\n.PresetsPage_metaChip[data-kind=background] .PresetsPage_chipValue {\n  color: var(--dsw-alias-state-business-primary);\n}\n.PresetsPage_metaChip[data-kind=deep] {\n  background: var(--dsw-alias-bg-layer-2);\n  border-color: var(--dsw-alias-border-l1);\n}\n.PresetsPage_metaChip[data-kind=rounds] {\n  background: var(--dsw-alias-bg-layer-2);\n  border-color: var(--dsw-alias-border-l1);\n}\n.PresetsPage_errorSummary,\n.PresetsPage_diagnostic,\n.PresetsPage_catalogError,\n.PresetsPage_switchOverride {\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 8px;\n  padding: 16px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-md);\n  background: var(--dsw-alias-bg-layer-1);\n  min-width: 0;\n}\n.PresetsPage_errorSummary:focus,\n.PresetsPage_errorLink:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: 3px;\n}\n.PresetsPage_errorTitle {\n  margin: 0;\n  font-weight: 500;\n  color: var(--dsw-alias-state-error-primary);\n}\n.PresetsPage_errorText,\n.PresetsPage_fieldError {\n  margin: 0;\n  color: var(--dsw-alias-state-error-primary);\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  font-size: 13px;\n  line-height: 1.6;\n}\n.PresetsPage_errorLink {\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n}\n.PresetsPage_notice {\n  margin: 0;\n  color: var(--dsw-alias-state-success-primary);\n  overflow-wrap: anywhere;\n}\n.PresetsPage_switchOverrideTitle {\n  margin: 0;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n.PresetsPage_switchOverrideFields {\n  margin: 0;\n  color: var(--dsw-alias-label-primary);\n  font-size: 13px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n.PresetsPage_empty {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  text-align: center;\n  gap: 12px;\n  padding: 48px 24px;\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px dashed var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-lg, 12px);\n}\n.PresetsPage_emptyIcon {\n  width: 44px;\n  height: 44px;\n  color: var(--dsw-alias-label-tertiary);\n  margin-bottom: 2px;\n}\n.PresetsPage_emptyTitle {\n  margin: 0;\n  font-size: 16px;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n.PresetsPage_empty .PresetsPage_hint {\n  max-width: 360px;\n  margin-bottom: 4px;\n}\n.PresetsPage_form {\n  display: flex;\n  flex-direction: column;\n  gap: 24px;\n  min-width: 0;\n}\n.PresetsPage_field {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n}\n.PresetsPage_fieldHeader {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  gap: 8px;\n}\n.PresetsPage_toggleCustom {\n  background: none;\n  border: none;\n  padding: 0;\n  font: inherit;\n  font-size: 12px;\n  color: var(--dsw-alias-brand-primary);\n  cursor: pointer;\n  text-decoration: underline;\n}\n.PresetsPage_toggleCustom:hover {\n  opacity: 0.8;\n}\n.PresetsPage_label {\n  font-size: 14px;\n  line-height: 1.5;\n  font-weight: 500;\n}\n.PresetsPage_input {\n  width: 100%;\n  min-width: 0;\n  box-sizing: border-box;\n  min-height: 36px;\n}\n.PresetsPage_input:focus-within {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: 3px;\n}\n.PresetsPage_field[data-state=error] .PresetsPage_input {\n  border-color: var(--dsw-alias-state-error-primary);\n}\n.PresetsPage_field[data-state=disabled] .PresetsPage_input {\n  opacity: 0.5;\n}\n.PresetsPage_control {\n  width: 100%;\n  min-width: 0;\n  box-sizing: border-box;\n  padding: 10px 12px;\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: var(--dsw-radius-md);\n  font: inherit;\n  font-size: 14px;\n  line-height: 1.6;\n}\n.PresetsPage_control:hover:not(:disabled) {\n  border-color: var(--dsw-alias-border-l4);\n}\n.PresetsPage_control:focus-visible,\n.PresetsPage_advancedToggle:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: 3px;\n}\n.PresetsPage_control:disabled {\n  opacity: 0.5;\n  cursor: not-allowed;\n}\n.PresetsPage_field[data-state=error] .PresetsPage_control {\n  border-color: var(--dsw-alias-state-error-primary);\n}\n.PresetsPage_body,\n.PresetsPage_source {\n  resize: vertical;\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n  min-height: 240px;\n}\n.PresetsPage_source {\n  min-height: 400px;\n}\n.PresetsPage_advanced {\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.PresetsPage_advancedToggle {\n  cursor: pointer;\n  padding-block: 16px;\n  font-size: 14px;\n  font-weight: 500;\n}\n.PresetsPage_advancedFields {\n  display: flex;\n  flex-direction: column;\n  gap: 24px;\n  padding-bottom: 8px;\n}\n.PresetsPage_formFooter {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 16px;\n  padding-top: 16px;\n  border-top: 1px solid var(--dsw-alias-border-l1);\n}\n.PresetsPage_confirmText {\n  margin: 0 0 16px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n@media (max-width: 640px) {\n  .PresetsPage_page {\n    padding-top: 20px;\n  }\n  .PresetsPage_header {\n    flex-direction: column;\n    gap: 16px;\n  }\n  .PresetsPage_header .PresetsPage_actions {\n    width: 100%;\n  }\n  .PresetsPage_cardHeader {\n    flex-direction: column;\n    gap: 12px;\n  }\n  .PresetsPage_cardActions,\n  .PresetsPage_rowActions {\n    width: 100%;\n    justify-content: flex-end;\n  }\n  .PresetsPage_action,\n  .PresetsPage_input {\n    min-height: 38px;\n  }\n  .PresetsPage_formFooter {\n    align-items: flex-start;\n  }\n  .PresetsPage_formFooter .PresetsPage_actions {\n    width: 100%;\n  }\n}\n\n";const __AGY_CSS__="/* src/client/AgyPage.module.css */\n.AgyPage_page {\n  box-sizing: border-box;\n  height: 100%;\n  min-width: 0;\n  overflow: auto;\n  padding: 28px clamp(16px, 4vw, 48px) 48px;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n}\n.AgyPage_content {\n  width: 100%;\n  max-width: 880px;\n  margin-inline: auto;\n  display: flex;\n  flex-direction: column;\n  gap: 20px;\n}\n.AgyPage_header {\n  display: flex;\n  justify-content: space-between;\n  align-items: flex-start;\n  gap: 16px;\n}\n.AgyPage_headingGroup {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n}\n.AgyPage_title {\n  margin: 0;\n  font-size: 20px;\n  line-height: 1.4;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n.AgyPage_subtitle {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.6;\n}\n.AgyPage_action {\n  min-height: 32px;\n  height: 32px;\n  padding: 0 12px;\n  font-size: 13px;\n  border-radius: var(--dsw-radius-md);\n  white-space: nowrap;\n  transition: all 0.15s ease;\n}\n.AgyPage_action:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: 2px;\n}\n.AgyPage_danger {\n  color: var(--dsw-alias-state-error-primary);\n}\n.AgyPage_hint {\n  margin: 0;\n  color: var(--dsw-alias-label-secondary);\n  font-size: 13px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n.AgyPage_notice,\n.AgyPage_error {\n  margin: 0;\n  padding: 10px 14px;\n  border-radius: var(--dsw-radius-md);\n  font-size: 13px;\n  line-height: 1.6;\n  overflow-wrap: anywhere;\n}\n.AgyPage_notice {\n  background: var(--dsw-alias-bg-layer-1);\n  border: 1px solid var(--dsw-alias-border-l1);\n}\n.AgyPage_error {\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, var(--dsw-alias-bg-layer-1));\n  border: 1px solid var(--dsw-alias-state-error-primary);\n  color: var(--dsw-alias-state-error-primary);\n}\n.AgyPage_list {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n}\n.AgyPage_card {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  padding: 16px 18px;\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: var(--dsw-radius-lg, 12px);\n  background: var(--dsw-alias-bg-layer-1);\n}\n.AgyPage_identity {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  min-width: 0;\n}\n.AgyPage_avatar {\n  flex: none;\n  width: 34px;\n  height: 34px;\n  border-radius: var(--dsw-radius-md, 8px);\n  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-2));\n  color: var(--dsw-alias-brand-primary);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  font-size: 14px;\n  font-weight: 600;\n  user-select: none;\n}\n.AgyPage_meta {\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n}\n.AgyPage_rowHeading {\n  display: flex;\n  align-items: center;\n  flex-wrap: wrap;\n  gap: 8px;\n}\n.AgyPage_rowTitle {\n  margin: 0;\n  font-size: 14px;\n  line-height: 1.4;\n  font-weight: 600;\n  overflow-wrap: anywhere;\n}\n.AgyPage_identifier {\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Monaco,\n    Consolas,\n    monospace;\n  font-size: 12px;\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n}\n.AgyPage_badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  padding: 2px 9px;\n  border-radius: 999px;\n  font-size: 12px;\n  line-height: 1.5;\n  border: 1px solid var(--dsw-alias-border-l1);\n  white-space: nowrap;\n}\n.AgyPage_badge[data-status=running] {\n  color: var(--dsw-alias-brand-primary);\n  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);\n}\n.AgyPage_badge[data-status=completed] {\n  color: var(--dsw-alias-state-success-primary, var(--dsw-alias-brand-primary));\n}\n.AgyPage_badge[data-status=failed],\n.AgyPage_badge[data-status=cancelled] {\n  color: var(--dsw-alias-state-error-primary);\n}\n.AgyPage_badge[data-status=unknown] {\n  color: var(--dsw-alias-label-secondary);\n}\n.AgyPage_dot {\n  width: 7px;\n  height: 7px;\n  border-radius: 50%;\n  background: currentColor;\n}\n.AgyPage_badge[data-status=running] .AgyPage_dot {\n  animation: AgyPage_agy-pulse 1.4s ease-in-out infinite;\n}\n@keyframes AgyPage_agy-pulse {\n  0%, 100% {\n    opacity: 1;\n  }\n  50% {\n    opacity: 0.35;\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .AgyPage_badge[data-status=running] .AgyPage_dot {\n    animation: none;\n  }\n}\n.AgyPage_actions {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: none;\n}\n.AgyPage_empty {\n  padding: 32px;\n  text-align: center;\n  border: 1px dashed var(--dsw-alias-border-l1);\n  border-radius: var(--dsw-radius-lg, 12px);\n}\n.AgyPage_emptyTitle {\n  margin: 0 0 6px;\n  font-size: 15px;\n  font-weight: 600;\n}\n\n";const __SETTINGS_CSS__="/* src/client/PanelVisibilityTab.module.css */\n.PanelVisibilityTab_tab {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  width: 100%;\n  max-width: 760px;\n  color: var(--dsw-alias-label-primary);\n}\n.PanelVisibilityTab_tab[aria-busy=true] {\n  opacity: 0.72;\n}\n.PanelVisibilityTab_row {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding: 12px 14px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 6px;\n  background: var(--dsw-alias-bg-layer-1);\n}\n.PanelVisibilityTab_control {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n  cursor: pointer;\n}\n.PanelVisibilityTab_control input {\n  margin: 0;\n  cursor: pointer;\n}\n.PanelVisibilityTab_select {\n  margin-left: 8px;\n  padding: 2px 6px;\n  border: 1px solid var(--dsw-alias-border-l2);\n  border-radius: 4px;\n  background: var(--dsw-alias-bg-layer-2);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n}\n.PanelVisibilityTab_select:disabled {\n  cursor: not-allowed;\n  opacity: 0.5;\n}\n.PanelVisibilityTab_control:has(input:disabled) {\n  cursor: not-allowed;\n}\n.PanelVisibilityTab_title {\n  color: var(--dsw-alias-label-primary);\n  font-weight: 500;\n}\n.PanelVisibilityTab_control:has(input:disabled) .PanelVisibilityTab_title {\n  opacity: 0.5;\n}\n.PanelVisibilityTab_desc {\n  margin: 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-tertiary);\n}\n.PanelVisibilityTab_hint {\n  margin: 0;\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-state-warn-primary);\n}\n\n";const __WIDGET_CSS__="/* src/client/SubagentWidget.module.css */\n.SubagentWidget_root {\n  box-sizing: border-box;\n  flex: none;\n  overflow: hidden;\n  margin: 0 auto;\n  width: calc(100% - var(--dsh-composer-side-clearance) - var(--dsh-composer-side-clearance) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset));\n  max-width: calc(var(--dsh-composer-card-max-width) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset) - var(--dsh-composer-dock-inset));\n  border: 1px solid var(--dsw-alias-border-l1);\n  border-radius: var(--dsw-radius-lg);\n  background: var(--dsw-specific-menu);\n  box-shadow: var(--dsw-elevation-panel);\n  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);\n  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);\n}\n.SubagentWidget_body {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  padding: 4px 10px 6px;\n}\n.SubagentWidget_header {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n.SubagentWidget_title {\n  flex: none;\n  font-size: 12px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n.SubagentWidget_count {\n  flex: 1 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.SubagentWidget_list {\n  display: flex;\n  flex-direction: column;\n  gap: 1px;\n  max-height: 240px;\n  overflow-y: auto;\n}\n.SubagentWidget_card {\n  display: grid;\n  grid-template-columns: 14px minmax(0, 1fr) auto;\n  align-items: baseline;\n  gap: 8px;\n  width: 100%;\n  min-width: 0;\n  padding: 2px 6px;\n  border: 0;\n  border-radius: var(--dsw-radius-sm, 4px);\n  background: transparent;\n  color: inherit;\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n}\n.SubagentWidget_card:hover:not(:disabled) {\n  background: var(--dsw-alias-bg-layer-2);\n}\n.SubagentWidget_card:focus-visible {\n  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary));\n  outline-offset: -2px;\n}\n.SubagentWidget_card[aria-disabled=true] {\n  cursor: default;\n}\n.SubagentWidget_card[aria-disabled=true] .SubagentWidget_rowTitle {\n  color: var(--dsw-alias-label-secondary);\n}\n.SubagentWidget_glyph {\n  display: grid;\n  place-items: center;\n  width: 14px;\n  height: 18px;\n}\n.SubagentWidget_check {\n  display: block;\n  color: var(--dsw-alias-state-success-primary, var(--dsw-alias-brand-primary));\n}\n.SubagentWidget_identity {\n  display: flex;\n  align-items: baseline;\n  gap: 6px;\n  min-width: 0;\n  overflow: hidden;\n}\n.SubagentWidget_rowTitle {\n  flex: 0 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  font-size: 13px;\n  line-height: 18px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.SubagentWidget_detail {\n  flex: 0 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.SubagentWidget_model {\n  flex: 1 1 auto;\n  min-width: 0;\n  overflow: hidden;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary);\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n.SubagentWidget_meta {\n  display: flex;\n  flex: none;\n  align-items: baseline;\n  gap: 6px;\n  font-size: 11px;\n  line-height: 16px;\n}\n.SubagentWidget_status {\n  color: var(--dsw-alias-label-secondary);\n}\n.SubagentWidget_card[data-status=running] .SubagentWidget_status {\n  color: var(--dsw-alias-brand-primary);\n}\n.SubagentWidget_card[data-status=ended] .SubagentWidget_status {\n  color: var(--dsw-alias-state-success-primary, var(--dsw-alias-brand-primary));\n}\n.SubagentWidget_elapsed {\n  font-family:\n    ui-monospace,\n    SFMono-Regular,\n    Menlo,\n    Monaco,\n    Consolas,\n    monospace;\n  color: var(--dsw-alias-label-tertiary);\n}\n.SubagentWidget_counts {\n  color: var(--dsw-alias-label-tertiary);\n}\n.SubagentWidget_more {\n  padding: 1px 6px;\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-tertiary);\n}\n.SubagentWidget_notice {\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-state-warn-primary);\n}\n";const module={exports:{}};const exports=module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  PANEL_ID: () => PANEL_ID,
  PANEL_LABEL: () => PANEL_LABEL,
  SubagentIcon: () => SubagentIcon,
  SubagentPage: () => SubagentPage,
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);
var import_react6 = require("react");

// src/preset-contract.ts
var PRESETS_CHANNEL = "/api";
var PRESETS_ENDPOINT_PREFIX = "subagent-presets/";
var PRESET_KEYS = ["name", "display_name", "description", "model", "thinking", "deep", "background", "maxRounds"];
var SUBAGENT_WIDGET_ROW_MIN = 1;
var SUBAGENT_WIDGET_ROW_MAX = 10;
var SUBAGENT_WIDGET_MAX_ROWS_DEFAULT = 3;
function normalizeWidgetMaxRows(value) {
  const numeric = typeof value === "string" ? Number(value) : value;
  if (typeof numeric !== "number" || !Number.isFinite(numeric)) return SUBAGENT_WIDGET_MAX_ROWS_DEFAULT;
  return Math.min(SUBAGENT_WIDGET_ROW_MAX, Math.max(SUBAGENT_WIDGET_ROW_MIN, Math.round(numeric)));
}

// src/client/PresetsPage.tsx
var import_react2 = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/strings.ts
var LANGUAGES = ["zh", "en", "ru", "es"];
var zh = {
  titles: { create: "\u65B0\u5EFA\u5B50\u667A\u80FD\u4F53", copy: "\u590D\u5236\u5B50\u667A\u80FD\u4F53", edit: "\u7F16\u8F91\u5B50\u667A\u80FD\u4F53", repair: "\u539F\u6587\u4FEE\u590D" },
  labels: { name: "\u5185\u90E8\u540D\u79F0", display_name: "\u663E\u793A\u540D", description: "\u804C\u8D23\u63CF\u8FF0", model: "\u6A21\u578B", thinking: "\u601D\u8003\u5F3A\u5EA6", deep: "\u6DF1\u5EA6", background: "\u540E\u53F0\u8FD0\u884C", maxRounds: "\u8F6E\u6570\u4E0A\u9650", body: "\u7CFB\u7EDF\u63D0\u793A\u8BCD", source: "\u5B8C\u6574 Markdown \u539F\u6587" },
  backToList: "\u8FD4\u56DE\u5217\u8868",
  agentsTitle: "\u5B50\u667A\u80FD\u4F53",
  copiedFrom: (id) => `\u590D\u5236\u81EA ${id}.md\uFF0C\u4FDD\u5B58\u4E3A\u65B0\u6587\u4EF6\u3002`,
  refreshing: "\u6B63\u5728\u5237\u65B0\u2026",
  refresh: "\u5237\u65B0",
  createAgent: "\u65B0\u5EFA\u5B50\u667A\u80FD\u4F53",
  directory: (path) => `\u76EE\u5F55\uFF1A${path}`,
  directoryHint: "\u6307\u5411\u6B64\u76EE\u5F55\u7684 profile \u5171\u4EAB\u9884\u8BBE\u3002\u4FEE\u6539\u5C06\u7528\u4E8E\u540E\u7EED\u8C03\u7528\uFF0C\u5DF2\u8FD0\u884C\u7684\u4EFB\u52A1\u4FDD\u6301\u539F\u63D0\u793A\u8BCD\u3002",
  errorActionIncomplete: "\u64CD\u4F5C\u672A\u5B8C\u6210",
  errorReadFailed: "\u8BFB\u53D6\u5931\u8D25",
  checkField: (label) => `\u68C0\u67E5${label}`,
  goToRepair: "\u8F6C\u5230\u539F\u6587\u4FEE\u590D",
  loadingPresets: "\u6B63\u5728\u8BFB\u53D6\u9884\u8BBE\u76EE\u5F55\u2026",
  refreshFailed: (hasList) => `\u672A\u80FD\u8BFB\u53D6\u6700\u65B0\u76EE\u5F55\u3002\u8BF7\u68C0\u67E5\u4E0A\u65B9\u9519\u8BEF\u540E\u5237\u65B0${hasList ? "\uFF1B\u4E0B\u65B9\u4FDD\u7559\u4E0A\u6B21\u8BFB\u53D6\u7684\u5217\u8868\u3002" : "\u3002"}`,
  emptyTitle: "\u6B64\u76EE\u5F55\u6682\u65E0\u5B50\u667A\u80FD\u4F53",
  emptyHint: "\u521B\u5EFA\u4E00\u4E2A\u5B50\u667A\u80FD\u4F53\uFF0C\u586B\u5199\u5B83\u7684\u804C\u8D23\u548C\u7CFB\u7EDF\u63D0\u793A\u8BCD\u3002",
  inheritDefault: "\u7EE7\u627F\u9ED8\u8BA4",
  inheritDefaultRoute: (route) => `\u7EE7\u627F\u9ED8\u8BA4 (${route})`,
  inheritDefaultWithNote: (note) => `\u7EE7\u627F\u9ED8\u8BA4${note}`,
  thinkingHint: "\u7559\u7A7A\u7EE7\u627F\u5F53\u524D\u90E8\u7F72\u7684\u601D\u8003\u8BBE\u7F6E\u3002",
  thinkingHintEfforts: (efforts) => `\u7559\u7A7A\u7EE7\u627F\u5F53\u524D\u90E8\u7F72\u7684\u601D\u8003\u8BBE\u7F6E\u3002\u5F53\u524D\u6A21\u578B\u53EF\u7528\uFF1A${efforts}\u3002`,
  thinkingInheritDeployment: "\u7EE7\u627F\u5F53\u524D\u90E8\u7F72\u7684\u601D\u8003\u8BBE\u7F6E",
  thinkingUnlisted: (id) => `${id} (\u672A\u5728\u5217\u8868\u4E2D)`,
  thinkingUnsupportedOption: "\u4E0D\u652F\u6301\u601D\u8003\u5F3A\u5EA6\uFF08\u7EE7\u627F/\u5173\u95ED\uFF09",
  thinkingUnsupportedValue: (id) => `${id} (\u8BE5\u6A21\u578B\u4E0D\u652F\u6301)`,
  thinkingUnsupportedHint: (model) => `\u5F53\u524D\u6A21\u578B\uFF08${model}\uFF09\u4E0D\u652F\u6301\u601D\u8003\u5F3A\u5EA6\u8BBE\u7F6E\u3002`,
  thinkingLoading: "\u6B63\u5728\u52A0\u8F7D\u53EF\u7528\u601D\u8003\u5F3A\u5EA6\u2026",
  thinkingFallbackHint: "\u672A\u5728\u6A21\u578B\u76EE\u5F55\u4E2D\u627E\u5230\u8BE5\u6A21\u578B\uFF0C\u63D0\u4F9B\u6807\u51C6\u601D\u8003\u5F3A\u5EA6\u9009\u9879\u3002",
  statusBadgeError: "\u6587\u4EF6\u9519\u8BEF",
  statusBadgeReady: "\u53EF\u7528",
  statusBadgeRaw: "\u539F\u6587\u7F16\u8F91",
  editAria: (id, isError) => `${isError ? "\u4FEE\u590D" : "\u7F16\u8F91"} ${id}`,
  copyAria: (id) => `\u590D\u5236 ${id}`,
  deleteAria: (id) => `\u5220\u9664 ${id}.md`,
  copyAction: "\u590D\u5236",
  editAction: "\u7F16\u8F91",
  deleteAction: "\u5220\u9664",
  parseError: "\u914D\u7F6E\u89E3\u6790\u5F02\u5E38",
  descriptionEmpty: "\u672A\u586B\u5199\u804C\u8D23\u63CF\u8FF0",
  unstructuredNotice: "\u6B64\u6587\u4EF6\u9700\u8981\u901A\u8FC7\u539F\u6587\u7F16\u8F91\u4FDD\u7559\u7ED3\u6784\u3002",
  modelRouteTitle: (value) => `\u6A21\u578B\u8DEF\u7531\uFF1A${value}`,
  modelChipLabel: "\u6A21\u578B\uFF1A",
  thinkingChipTitle: (value) => `\u601D\u8003\u5F3A\u5EA6\uFF1A${value}`,
  thinkingChipLabel: "\u601D\u8003\u5F3A\u5EA6\uFF1A",
  backgroundContinuousTitle: "\u540E\u53F0\u53EF\u6301\u7EED\u4F1A\u8BDD",
  backgroundOnceTitle: "\u524D\u53F0\u4E00\u6B21\u6027\u8FD0\u884C",
  backgroundContinuous: "\u540E\u53F0\u53EF\u6301\u7EED",
  backgroundForeground: "\u524D\u53F0\u8FD0\u884C",
  deepLeafTitle: "\u53F6\u5B50\u8282\u70B9\uFF1A\u7981\u6B62\u6D3E\u53D1\u5B50\u4EE3\u7406",
  deepDispatchTitle: (depth) => `\u6D3E\u53D1\u6DF1\u5EA6\uFF1A${depth}`,
  deepLeaf: "\u53F6\u5B50(\u7981\u6D3E\u53D1)",
  deepValue: (depth) => `\u6DF1\u5EA6\uFF1A${depth}`,
  roundsTitle: (rounds) => `\u5355\u6B21\u4F1A\u8BDD\u8F6E\u6570\u4E0A\u9650\uFF1A${rounds} \u8F6E`,
  roundsValue: (rounds) => `\u4E0A\u9650 ${rounds} \u8F6E`,
  nameHintEditable: "\u65B0\u6587\u4EF6\u540D\u7B49\u4E8E\u5185\u90E8\u540D\u79F0\uFF1B\u4F7F\u7528\u5B89\u5168\u4E14\u552F\u4E00\u7684\u540D\u79F0\u3002",
  nameHintFixed: "\u5185\u90E8\u540D\u79F0\u56FA\u5B9A\u4E3A\u5F53\u524D\u6587\u4EF6\u6807\u8BC6\uFF0C\u4E0D\u80FD\u901A\u8FC7\u7F16\u8F91\u6216\u4FEE\u590D\u6539\u540D\u3002",
  diagnosticTitle: "\u539F\u6587\u4EF6\u8BCA\u65AD",
  sourceHint: (id) => `\u5305\u542B frontmatter \u548C\u7CFB\u7EDF\u63D0\u793A\u8BCD\u3002\u5C06 name \u7EA0\u6B63\u4E3A ${id}\uFF1B\u4FDD\u5B58\u65F6\u6309\u540C\u4E00\u89C4\u5219\u6821\u9A8C\u3002`,
  displayNameHint: "\u53EF\u7559\u7A7A\uFF0C\u4F7F\u7528\u5185\u90E8\u540D\u79F0\u4F5C\u4E3A\u663E\u793A\u6807\u7B7E\u3002\u53D8\u66F4\u5DF2\u6709\u663E\u793A\u540D\u65F6\u4F1A\u63D0\u793A\u5386\u53F2\u4EFB\u52A1\u5F71\u54CD\u3002",
  descriptionHint: "\u4E00\u884C\u804C\u8D23\u63CF\u8FF0\uFF0C\u7528\u4E8E\u5E2E\u52A9\u9009\u62E9\u5408\u9002\u7684\u5B50\u667A\u80FD\u4F53\u3002",
  customModelHint: "\u586B\u5199\u81EA\u5B9A\u4E49 provider/model \u8DEF\u7531\uFF08\u4F8B\u5982 openai/gpt-6.1-sol\uFF09\u6216\u7559\u7A7A\u7EE7\u627F\u9ED8\u8BA4\u3002",
  customModelPlaceholder: "\u4F8B\u5982\uFF1Aopenai/gpt-6.1-sol",
  selectFromList: "\u4ECE\u5217\u8868\u9009\u62E9",
  catalogModelHint: "\u4ECE\u5F53\u524D\u90E8\u7F72\u5DF2\u542F\u7528\u7684\u6A21\u578B\u4E2D\u9009\u62E9\uFF1B\u7559\u7A7A\u7EE7\u627F\u9ED8\u8BA4\u8BBE\u7F6E\u3002",
  notInCatalogGroup: "\u5F53\u524D\u8BBE\u7F6E / \u672A\u5728\u76EE\u5F55\u4E2D",
  customInputOption: "\u81EA\u5B9A\u4E49\u8F93\u5165\u2026",
  customInputButton: "\u81EA\u5B9A\u4E49\u8F93\u5165",
  loadingCatalog: "\u6B63\u5728\u52A0\u8F7D\u6A21\u578B\u76EE\u5F55\u2026",
  catalogError: (error) => `\u6A21\u578B\u76EE\u5F55\u52A0\u8F7D\u5931\u8D25\uFF1A${error}`,
  catalogErrorHint: "\u5F53\u524D\u6A21\u578B\u503C\u4ECD\u4FDD\u7559\uFF0C\u53EF\u7EE7\u7EED\u4F7F\u7528\u81EA\u5B9A\u4E49\u8DEF\u7531\u3002",
  retryCatalog: "\u91CD\u8BD5\u6A21\u578B\u76EE\u5F55",
  catalogFailure: (name, message) => `\u6A21\u578B\u76EE\u5F55 ${name}\uFF1A${message}`,
  bodyHint: "\u4F5C\u4E3A\u7CFB\u7EDF\u63D0\u793A\u8BCD\u539F\u6837\u4F7F\u7528\uFF0C\u652F\u6301 Markdown\u3002",
  advancedTitle: "\u9AD8\u7EA7\u8BBE\u7F6E",
  deepHint: "\u7559\u7A7A\u6CBF\u7528\u7F3A\u7701\u6DF1\u5EA6 1\uFF1B0 \u7981\u6B62\u6B64\u89D2\u8272\u7EE7\u7EED\u6D3E\u53D1\u5B50\u4EE3\u7406\u3002",
  deepPlaceholder: "\u7EE7\u627F\uFF081\uFF09",
  backgroundHint: "\u7559\u7A7A\u6CBF\u7528\u7F3A\u7701\u524D\u53F0\uFF1Btrue \u4E3A\u540E\u53F0\u53EF\u6301\u7EED\u4F1A\u8BDD\u3002",
  backgroundInheritOption: "\u7EE7\u627F\uFF08\u524D\u53F0\uFF09",
  backgroundFalseOption: "false\uFF08\u524D\u53F0\uFF09",
  backgroundTrueOption: "true\uFF08\u540E\u53F0\uFF09",
  maxRoundsHint: "\u7559\u7A7A\u7EE7\u627F\u5168\u5C40\u8F6E\u6570\u4E0A\u9650\uFF1B\u586B\u5199\u6B63\u6574\u6570\u3002",
  maxRoundsPlaceholder: "\u7EE7\u627F\u5168\u5C40",
  saving: "\u6B63\u5728\u4FDD\u5B58\u2026",
  unsavedChanges: "\u6709\u672A\u4FDD\u5B58\u7684\u4FEE\u6539",
  noChanges: "\u5C1A\u672A\u4FEE\u6539",
  cancel: "\u53D6\u6D88",
  savePreset: "\u4FDD\u5B58\u9884\u8BBE",
  deleteConfirmTitle: (id) => `\u5220\u9664 ${id}.md\uFF1F`,
  displayNameConfirmTitle: "\u786E\u8BA4\u663E\u793A\u540D\u53D8\u66F4",
  discardConfirmTitle: "\u653E\u5F03\u672A\u4FDD\u5B58\u7684\u4FEE\u6539\uFF1F",
  closeLabel: "\u53D6\u6D88\u786E\u8BA4",
  confirmDelete: "\u786E\u8BA4\u5220\u9664",
  confirmSave: "\u786E\u8BA4\u5E76\u4FDD\u5B58",
  discardChanges: "\u653E\u5F03\u4FEE\u6539",
  deleteConfirmText: (id) => `\u5C06\u5220\u9664 ${id}.md\u3002\u6240\u6709\u6307\u5411\u6B64\u76EE\u5F55\u7684 profile \u90FD\u5C06\u5931\u53BB\u6B64\u9884\u8BBE\uFF1B\u5220\u9664\u540E\u65E0\u6CD5\u4ECE\u672C\u9875\u6062\u590D\u3002`,
  displayNameConfirmText: "\u663E\u793A\u540D\u65B0\u589E\u3001\u6E05\u9664\u6216\u53D8\u66F4\u4F1A\u6539\u53D8\u67E5\u627E\u5386\u53F2\u4EFB\u52A1\u65F6\u4F7F\u7528\u7684\u663E\u793A\u6807\u7B7E\u3002\u65E7\u4EFB\u52A1\u53EF\u80FD\u65E0\u6CD5\u518D\u6309 name \u7EED\u8DD1\u6216\u8FFD\u95EE\uFF0C\u5386\u53F2\u8BB0\u5F55\u4E0D\u4F1A\u8FC1\u79FB\u3002",
  discardRefreshText: "\u5237\u65B0\u5C06\u4E22\u5F03\u5F53\u524D\u8F93\u5165\u5E76\u91CD\u65B0\u8BFB\u53D6\u76EE\u5F55\u3002",
  discardRepairText: "\u5C06\u4E22\u5F03\u5F53\u524D\u8868\u5355\u8F93\u5165\uFF0C\u5E76\u6253\u5F00\u8BFB\u53D6\u65F6\u7684\u5B8C\u6574\u539F\u6587\u3002",
  discardListText: "\u8FD4\u56DE\u5217\u8868\u5C06\u4E22\u5F03\u5F53\u524D\u8F93\u5165\u3002",
  confirmTarget: (id) => `\u76EE\u6807\uFF1A${id}.md`,
  deletedNotice: (id) => `\u5DF2\u5220\u9664 ${id}.md`,
  savedNotice: (id) => `\u5DF2\u4FDD\u5B58 ${id}.md`,
  switchFollow: "\u8DDF\u968F",
  switchFollows: (value) => `\u8DDF\u968F \u00B7 ${value}`,
  switchSet: "\u5DF2\u6307\u5B9A",
  switchEnable: "\u542F\u7528",
  switchEnableAria: (name, on) => `${on ? "\u505C\u7528" : "\u542F\u7528"} ${name}`,
  switchModel: "\u6A21\u578B",
  switchThinking: "\u601D\u8003\u6863\u4F4D",
  switchDispatch: "\u8FD0\u884C\u65B9\u5F0F",
  switchResume: "\u65AD\u70B9\u7EED\u8DD1",
  switchRounds: "\u8F6E\u6B21\u4E0A\u9650",
  switchForeground: "\u524D\u53F0",
  switchBackground: "\u540E\u53F0",
  switchResumeOn: "\u5F00",
  switchResumeOff: "\u5173",
  switchResumeAuto: "\u81EA\u52A8",
  switchResumeOptIn: "\u4EC5\u663E\u5F0F resume",
  switchNoCap: "\u4E0D\u9650",
  switchNotApplicable: "\u4E0D\u9002\u7528",
  switchFixed: "\u56FA\u5B9A",
  switchSaving: "\u4FDD\u5B58\u4E2D\u2026",
  switchSaveFailed: (name, error) => `\u4FDD\u5B58 ${name} \u7684\u5F00\u5173\u5931\u8D25\uFF1A${error}`,
  switchUpdatedElsewhere: "\u53E6\u4E00\u65B9\u5DF2\u66F4\u65B0",
  switchInvalid: (field, reason) => `${field} \u65E0\u6548\uFF1A${reason}`,
  switchAgyBusy: "agy \u6709\u4EFB\u52A1\u5728\u8FD0\u884C\uFF0C\u5148\u505C\u6B62\u518D\u5173\u95ED",
  switchResumeBgHint: "\u540E\u53F0\u8FD0\u884C\u4E0D\u652F\u6301\u7EED\u8DD1",
  switchBrokenHint: "\u6587\u4EF6\u89E3\u6790\u5931\u8D25\uFF0C\u53EA\u80FD\u5207\u6362\u542F\u7528",
  switchEffortUnsupported: (model) => `${model} \u4E0D\u652F\u6301\u601D\u8003\u6863\u4F4D`,
  switchEffectiveHint: "\u751F\u6548\u503C\u6309\u670D\u52A1\u8FDB\u7A0B\u5DE5\u4F5C\u76EE\u5F55\u8BA1\u7B97",
  switchOverrideTitle: "\u884C\u5185\u5F00\u5173\u8986\u76D6\u751F\u6548\u4E2D",
  switchOverrideHint: (follow) => `\u8FD0\u884C\u65F6\u4EE5\u5361\u7247\u884C\u5185\u5F00\u5173\u4E3A\u51C6\uFF0C\u6B64\u5904\u7F16\u8F91\u7684\u662F .md \u56DE\u9000\u503C\uFF1B\u8981\u8BA9\u8FD9\u91CC\u7684\u4FEE\u6539\u751F\u6548\uFF0C\u8BF7\u5148\u4FDD\u5B58\u4FEE\u6539\uFF0C\u518D\u56DE\u5217\u8868\u9875\u628A\u5BF9\u5E94\u884C\u5185\u5F00\u5173\u6539\u56DE\u300C${follow}\u300D\u3002`,
  copyOverrideNoteTitle: "\u6E90 agent \u7684\u884C\u5185\u5F00\u5173\u4E0D\u968F\u590D\u5236",
  copyOverrideNoteHint: "\u4EE5\u4E0B\u884C\u5185\u5F00\u5173\u4EC5\u4F5C\u7528\u4E8E\u6E90 agent\uFF1B\u526F\u672C\u7684 .md \u53EA\u542B\u8868\u5355\u4E2D\u7684\u56DE\u9000\u503C\uFF0C\u5982\u9700\u76F8\u540C\u8986\u76D6\u8BF7\u4FDD\u5B58\u540E\u5728\u526F\u672C\u5361\u7247\u4E0A\u5355\u72EC\u8BBE\u7F6E\u3002",
  modelProfileNoteTitle: "\u6A21\u578B profile \u8986\u76D6\u751F\u6548\u4E2D",
  modelProfileNoteHint: "\u8BE5\u503C\u6765\u81EA\u5DE5\u4F5C\u533A .dsh-profile \u9489\u4F4F\u7684 profile\uFF1B\u884C\u5185\u5F00\u5173\u4ECD\u4F18\u5148\u4E8E\u5B83\uFF0C\u6B64\u5904\u7F16\u8F91\u7684\u662F .md \u56DE\u9000\u503C\u3002",
  copyProfileNoteTitle: "\u6E90 agent \u7684\u6A21\u578B profile \u9489\u4F4F\u4E0D\u968F\u590D\u5236",
  copyProfileNoteHint: "\u4EE5\u4E0B profile \u503C\u53EA\u63CF\u8FF0\u6E90 agent \u7684\u8FD0\u884C\u72B6\u6001\uFF1B\u526F\u672C\u4F7F\u7528\u65B0\u540D\u5B57\uFF0C\u4E0D\u4F1A\u5E26\u4E0A\u6E90 agent \u7684 .dsh-profile \u9489\u4F4F\u3002\u6B64\u8868\u5355\u7F16\u8F91\u7684\u53EA\u662F\u526F\u672C .md \u7684\u56DE\u9000\u503C\u3002"
};
var ru = {
  titles: { create: "\u041D\u043E\u0432\u044B\u0439 \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442", copy: "\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430", edit: "\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430", repair: "\u0420\u0435\u043C\u043E\u043D\u0442 \u0438\u0441\u0445\u043E\u0434\u043D\u0438\u043A\u0430" },
  labels: { name: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0435\u0435 \u0438\u043C\u044F", display_name: "\u041E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u0435\u043C\u043E\u0435 \u0438\u043C\u044F", description: "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043E\u0431\u044F\u0437\u0430\u043D\u043D\u043E\u0441\u0442\u0435\u0439", model: "\u041C\u043E\u0434\u0435\u043B\u044C", thinking: "\u0423\u0440\u043E\u0432\u0435\u043D\u044C thinking", deep: "\u0413\u043B\u0443\u0431\u0438\u043D\u0430", background: "\u0424\u043E\u043D\u043E\u0432\u044B\u0439 \u0437\u0430\u043F\u0443\u0441\u043A", maxRounds: "\u041B\u0438\u043C\u0438\u0442 \u0440\u0430\u0443\u043D\u0434\u043E\u0432", body: "\u0421\u0438\u0441\u0442\u0435\u043C\u043D\u0430\u044F \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0430", source: "\u041F\u043E\u043B\u043D\u044B\u0439 \u0438\u0441\u0445\u043E\u0434\u043D\u044B\u0439 Markdown" },
  backToList: "\u041A \u0441\u043F\u0438\u0441\u043A\u0443",
  agentsTitle: "\u0421\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u044B",
  copiedFrom: (id) => `\u0421\u043A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u043D\u043E \u0438\u0437 ${id}.md \u2014 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u0435\u0442\u0441\u044F \u043A\u0430\u043A \u043D\u043E\u0432\u044B\u0439 \u0444\u0430\u0439\u043B.`,
  refreshing: "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435\u2026",
  refresh: "\u041E\u0431\u043D\u043E\u0432\u0438\u0442\u044C",
  createAgent: "\u041D\u043E\u0432\u044B\u0439 \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442",
  directory: (path) => `\u041A\u0430\u0442\u0430\u043B\u043E\u0433: ${path}`,
  directoryHint: "\u041F\u0440\u043E\u0444\u0438\u043B\u0438, \u0443\u043A\u0430\u0437\u044B\u0432\u0430\u044E\u0449\u0438\u0435 \u043D\u0430 \u044D\u0442\u043E\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433, \u0440\u0430\u0437\u0434\u0435\u043B\u044F\u044E\u0442 \u043F\u0440\u0435\u0441\u0435\u0442\u044B. \u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0431\u0443\u0434\u0443\u0442 \u043F\u0440\u0438\u043C\u0435\u043D\u044F\u0442\u044C\u0441\u044F \u043A \u043F\u043E\u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u043C \u0432\u044B\u0437\u043E\u0432\u0430\u043C; \u0443\u0436\u0435 \u0437\u0430\u043F\u0443\u0449\u0435\u043D\u043D\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u044E\u0442 \u0438\u0441\u0445\u043E\u0434\u043D\u0443\u044E \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0443.",
  errorActionIncomplete: "\u041E\u043F\u0435\u0440\u0430\u0446\u0438\u044F \u043D\u0435 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430",
  errorReadFailed: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0447\u0442\u0435\u043D\u0438\u044F",
  checkField: (label) => `\u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C ${label}`,
  goToRepair: "\u041F\u0435\u0440\u0435\u0439\u0442\u0438 \u043A \u0440\u0435\u043C\u043E\u043D\u0442\u0443 \u0438\u0441\u0445\u043E\u0434\u043D\u0438\u043A\u0430",
  loadingPresets: "\u0427\u0442\u0435\u043D\u0438\u0435 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u043F\u0440\u0435\u0441\u0435\u0442\u043E\u0432\u2026",
  refreshFailed: (hasList) => `\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0430\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u044B\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433; \u043F\u0440\u043E\u0432\u0435\u0440\u044C\u0442\u0435 \u043E\u0448\u0438\u0431\u043A\u0443 \u0432\u044B\u0448\u0435 \u0438 \u043E\u0431\u043D\u043E\u0432\u0438\u0442\u0435${hasList ? "; \u043D\u0438\u0436\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D \u0441\u043F\u0438\u0441\u043E\u043A \u043F\u0440\u043E\u0448\u043B\u043E\u0433\u043E \u0447\u0442\u0435\u043D\u0438\u044F." : "."}`,
  emptyTitle: "\u0412 \u044D\u0442\u043E\u043C \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0435 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442 \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u043E\u0432",
  emptyHint: "\u0421\u043E\u0437\u0434\u0430\u0439\u0442\u0435 \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430 \u0438 \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u0435\u0433\u043E \u043E\u0431\u044F\u0437\u0430\u043D\u043D\u043E\u0441\u0442\u0438 \u0438 \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u0443\u044E \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0443.",
  inheritDefault: "\u041D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E",
  inheritDefaultRoute: (route) => `\u041D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C (${route})`,
  inheritDefaultWithNote: (note) => `\u041D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E${note}`,
  thinkingHint: "\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u0443\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 thinking \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E \u0440\u0430\u0437\u0432\u0451\u0440\u0442\u044B\u0432\u0430\u043D\u0438\u044F.",
  thinkingHintEfforts: (efforts) => `\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u0443\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 thinking \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E \u0440\u0430\u0437\u0432\u0451\u0440\u0442\u044B\u0432\u0430\u043D\u0438\u044F. \u0414\u043E\u0441\u0442\u0443\u043F\u043D\u043E \u0434\u043B\u044F \u0442\u0435\u043A\u0443\u0449\u0435\u0439 \u043C\u043E\u0434\u0435\u043B\u0438: ${efforts}.`,
  thinkingInheritDeployment: "\u041D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438 thinking \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E \u0440\u0430\u0437\u0432\u0451\u0440\u0442\u044B\u0432\u0430\u043D\u0438\u044F",
  thinkingUnlisted: (id) => `${id} (\u043D\u0435\u0442 \u0432 \u0441\u043F\u0438\u0441\u043A\u0435)`,
  thinkingUnsupportedOption: "\u041D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u0443\u0440\u043E\u0432\u043D\u0438 thinking (\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u043D\u0438\u0435/\u0432\u044B\u043A\u043B.)",
  thinkingUnsupportedValue: (id) => `${id} (\u043C\u043E\u0434\u0435\u043B\u044C \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442)`,
  thinkingUnsupportedHint: (model) => `\u041C\u043E\u0434\u0435\u043B\u044C (${model}) \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0443 \u0443\u0440\u043E\u0432\u043D\u0435\u0439 thinking.`,
  thinkingLoading: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0434\u043E\u0441\u0442\u0443\u043F\u043D\u044B\u0445 \u0443\u0440\u043E\u0432\u043D\u0435\u0439 thinking\u2026",
  thinkingFallbackHint: "\u041C\u043E\u0434\u0435\u043B\u044C \u043D\u0435 \u043D\u0430\u0439\u0434\u0435\u043D\u0430 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0435 \u043C\u043E\u0434\u0435\u043B\u0435\u0439; \u043F\u0440\u0435\u0434\u043B\u0430\u0433\u0430\u044E\u0442\u0441\u044F \u0441\u0442\u0430\u043D\u0434\u0430\u0440\u0442\u043D\u044B\u0435 \u0443\u0440\u043E\u0432\u043D\u0438 thinking.",
  statusBadgeError: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0444\u0430\u0439\u043B\u0430",
  statusBadgeReady: "\u0413\u043E\u0442\u043E\u0432",
  statusBadgeRaw: "\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435 \u0438\u0441\u0445\u043E\u0434\u043D\u0438\u043A\u0430",
  editAria: (id, isError) => `${isError ? "\u0420\u0435\u043C\u043E\u043D\u0442" : "\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C"} ${id}`,
  copyAria: (id) => `\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C ${id}`,
  deleteAria: (id) => `\u0423\u0434\u0430\u043B\u0438\u0442\u044C ${id}.md`,
  copyAction: "\u041A\u043E\u043F\u0438\u0440\u043E\u0432\u0430\u0442\u044C",
  editAction: "\u0420\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C",
  deleteAction: "\u0423\u0434\u0430\u043B\u0438\u0442\u044C",
  parseError: "\u041E\u0448\u0438\u0431\u043A\u0430 \u0440\u0430\u0437\u0431\u043E\u0440\u0430 \u043A\u043E\u043D\u0444\u0438\u0433\u0443\u0440\u0430\u0446\u0438\u0438",
  descriptionEmpty: "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u043E",
  unstructuredNotice: "\u0427\u0442\u043E\u0431\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0443, \u044D\u0442\u043E\u0442 \u0444\u0430\u0439\u043B \u043D\u0443\u0436\u043D\u043E \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u0442\u044C \u043A\u0430\u043A \u0438\u0441\u0445\u043E\u0434\u043D\u0438\u043A.",
  modelRouteTitle: (value) => `\u041C\u0430\u0440\u0448\u0440\u0443\u0442 \u043C\u043E\u0434\u0435\u043B\u0438: ${value}`,
  modelChipLabel: "\u041C\u043E\u0434\u0435\u043B\u044C: ",
  thinkingChipTitle: (value) => `\u0423\u0440\u043E\u0432\u0435\u043D\u044C thinking: ${value}`,
  thinkingChipLabel: "Thinking: ",
  backgroundContinuousTitle: "\u041D\u0435\u043F\u0440\u0435\u0440\u044B\u0432\u043D\u0430\u044F \u0444\u043E\u043D\u043E\u0432\u0430\u044F \u0441\u0435\u0441\u0441\u0438\u044F",
  backgroundOnceTitle: "\u0420\u0430\u0437\u043E\u0432\u044B\u0439 \u0437\u0430\u043F\u0443\u0441\u043A \u043D\u0430 \u043F\u0435\u0440\u0435\u0434\u043D\u0435\u043C \u043F\u043B\u0430\u043D\u0435",
  backgroundContinuous: "\u0424\u043E\u043D, \u043D\u0435\u043F\u0440\u0435\u0440\u044B\u0432\u043D\u044B\u0439",
  backgroundForeground: "\u041F\u0435\u0440\u0435\u0434\u043D\u0438\u0439 \u043F\u043B\u0430\u043D",
  deepLeafTitle: "\u041B\u0438\u0441\u0442\u043E\u0432\u043E\u0439 \u0443\u0437\u0435\u043B: \u0437\u0430\u043F\u0443\u0441\u043A \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u043E\u0432 \u0437\u0430\u043F\u0440\u0435\u0449\u0451\u043D",
  deepDispatchTitle: (depth) => `\u0413\u043B\u0443\u0431\u0438\u043D\u0430 \u0437\u0430\u043F\u0443\u0441\u043A\u0430: ${depth}`,
  deepLeaf: "\u041B\u0438\u0441\u0442 (\u0431\u0435\u0437 \u0437\u0430\u043F\u0443\u0441\u043A\u0430)",
  deepValue: (depth) => `\u0413\u043B\u0443\u0431\u0438\u043D\u0430: ${depth}`,
  roundsTitle: (rounds) => `\u041B\u0438\u043C\u0438\u0442 \u0440\u0430\u0443\u043D\u0434\u043E\u0432 \u043E\u0434\u043D\u043E\u0439 \u0441\u0435\u0441\u0441\u0438\u0438: ${rounds}`,
  roundsValue: (rounds) => `\u041B\u0438\u043C\u0438\u0442: ${rounds}`,
  nameHintEditable: "\u041D\u043E\u0432\u043E\u0435 \u0438\u043C\u044F \u0444\u0430\u0439\u043B\u0430 \u0440\u0430\u0432\u043D\u043E \u0432\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0435\u043C\u0443 \u0438\u043C\u0435\u043D\u0438; \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0439\u0442\u0435 \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E\u0435 \u0443\u043D\u0438\u043A\u0430\u043B\u044C\u043D\u043E\u0435 \u0438\u043C\u044F.",
  nameHintFixed: "\u0412\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0435\u0435 \u0438\u043C\u044F \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043E \u0437\u0430 \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440\u043E\u043C \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E \u0444\u0430\u0439\u043B\u0430; \u043F\u0435\u0440\u0435\u0438\u043C\u0435\u043D\u043E\u0432\u0430\u0442\u044C \u0435\u0433\u043E \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u0435\u043C \u0438\u043B\u0438 \u0440\u0435\u043C\u043E\u043D\u0442\u043E\u043C \u043D\u0435\u043B\u044C\u0437\u044F.",
  diagnosticTitle: "\u0414\u0438\u0430\u0433\u043D\u043E\u0441\u0442\u0438\u043A\u0430 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0430",
  sourceHint: (id) => `\u0421\u043E\u0434\u0435\u0440\u0436\u0438\u0442 frontmatter \u0438 \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u0443\u044E \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0443. name \u0438\u0441\u043F\u0440\u0430\u0432\u043B\u044F\u0435\u0442\u0441\u044F \u043D\u0430 ${id}; \u043F\u0440\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0438 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u043F\u043E \u0442\u0435\u043C \u0436\u0435 \u043F\u0440\u0430\u0432\u0438\u043B\u0430\u043C.`,
  displayNameHint: "\u041C\u043E\u0436\u043D\u043E \u043E\u0441\u0442\u0430\u0432\u0438\u0442\u044C \u043F\u0443\u0441\u0442\u044B\u043C \u2014 \u0432 \u043A\u0430\u0447\u0435\u0441\u0442\u0432\u0435 \u043C\u0435\u0442\u043A\u0438 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F \u0432\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0435\u0435 \u0438\u043C\u044F. \u041F\u0440\u0438 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0438 \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0443\u044E\u0449\u0435\u0433\u043E \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u0435\u043C\u043E\u0433\u043E \u0438\u043C\u0435\u043D\u0438 \u043F\u043E\u044F\u0432\u0438\u0442\u0441\u044F \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0435 \u043E \u0432\u043B\u0438\u044F\u043D\u0438\u0438 \u043D\u0430 \u0438\u0441\u0442\u043E\u0440\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0437\u0430\u0434\u0430\u0447\u0438.",
  descriptionHint: "\u041E\u0434\u043D\u043E\u0441\u0442\u0440\u043E\u0447\u043D\u043E\u0435 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 \u043E\u0431\u044F\u0437\u0430\u043D\u043D\u043E\u0441\u0442\u0435\u0439, \u043F\u043E\u043C\u043E\u0433\u0430\u044E\u0449\u0435\u0435 \u0432\u044B\u0431\u0440\u0430\u0442\u044C \u043F\u043E\u0434\u0445\u043E\u0434\u044F\u0449\u0435\u0433\u043E \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430.",
  customModelHint: "\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0439 \u043C\u0430\u0440\u0448\u0440\u0443\u0442 provider/model (\u043D\u0430\u043F\u0440\u0438\u043C\u0435\u0440, openai/gpt-6.1-sol) \u0438\u043B\u0438 \u043E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E.",
  customModelPlaceholder: "\u041D\u0430\u043F\u0440\u0438\u043C\u0435\u0440: openai/gpt-6.1-sol",
  selectFromList: "\u0412\u044B\u0431\u0440\u0430\u0442\u044C \u0438\u0437 \u0441\u043F\u0438\u0441\u043A\u0430",
  catalogModelHint: "\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043C\u043E\u0434\u0435\u043B\u044C, \u0432\u043A\u043B\u044E\u0447\u0451\u043D\u043D\u0443\u044E \u0432 \u0442\u0435\u043A\u0443\u0449\u0435\u043C \u0440\u0430\u0437\u0432\u0451\u0440\u0442\u044B\u0432\u0430\u043D\u0438\u0438; \u043E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u0443\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E.",
  notInCatalogGroup: "\u0422\u0435\u043A\u0443\u0449\u0430\u044F \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0430 / \u043D\u0435\u0442 \u0432 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0435",
  customInputOption: "\u0421\u0432\u043E\u0439 \u0432\u0430\u0440\u0438\u0430\u043D\u0442\u2026",
  customInputButton: "\u0421\u0432\u043E\u0439 \u0432\u0430\u0440\u0438\u0430\u043D\u0442",
  loadingCatalog: "\u0417\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u043C\u043E\u0434\u0435\u043B\u0435\u0439\u2026",
  catalogError: (error) => `\u041D\u0435 \u0443\u0434\u0430\u043B\u043E\u0441\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C \u043A\u0430\u0442\u0430\u043B\u043E\u0433 \u043C\u043E\u0434\u0435\u043B\u0435\u0439: ${error}`,
  catalogErrorHint: "\u0422\u0435\u043A\u0443\u0449\u0435\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u043C\u043E\u0434\u0435\u043B\u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u043E; \u043C\u043E\u0436\u043D\u043E \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0442\u044C \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u0442\u044C \u0441\u043E\u0431\u0441\u0442\u0432\u0435\u043D\u043D\u044B\u0439 \u043C\u0430\u0440\u0448\u0440\u0443\u0442.",
  retryCatalog: "\u041F\u043E\u0432\u0442\u043E\u0440\u0438\u0442\u044C \u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430",
  catalogFailure: (name, message) => `\u041A\u0430\u0442\u0430\u043B\u043E\u0433 \u043C\u043E\u0434\u0435\u043B\u0435\u0439 ${name}: ${message}`,
  bodyHint: "\u0418\u0441\u043F\u043E\u043B\u044C\u0437\u0443\u0435\u0442\u0441\u044F \u0434\u043E\u0441\u043B\u043E\u0432\u043D\u043E \u043A\u0430\u043A \u0441\u0438\u0441\u0442\u0435\u043C\u043D\u0430\u044F \u043F\u043E\u0434\u0441\u043A\u0430\u0437\u043A\u0430; \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F Markdown.",
  advancedTitle: "\u0414\u043E\u043F\u043E\u043B\u043D\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u043A\u0438",
  deepHint: "\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u043F\u0440\u0438\u043C\u0435\u043D\u0438\u0442\u044C \u0433\u043B\u0443\u0431\u0438\u043D\u0443 \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E 1; 0 \u0437\u0430\u043F\u0440\u0435\u0449\u0430\u0435\u0442 \u044D\u0442\u043E\u043C\u0443 \u0430\u0433\u0435\u043D\u0442\u0443 \u0437\u0430\u043F\u0443\u0441\u043A\u0430\u0442\u044C \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u043E\u0432.",
  deepPlaceholder: "\u041D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C (1)",
  backgroundHint: "\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u043F\u0440\u0438\u043C\u0435\u043D\u0438\u0442\u044C \u043F\u0435\u0440\u0435\u0434\u043D\u0438\u0439 \u043F\u043B\u0430\u043D \u043F\u043E \u0443\u043C\u043E\u043B\u0447\u0430\u043D\u0438\u044E; true = \u043D\u0435\u043F\u0440\u0435\u0440\u044B\u0432\u043D\u0430\u044F \u0444\u043E\u043D\u043E\u0432\u0430\u044F \u0441\u0435\u0441\u0441\u0438\u044F.",
  backgroundInheritOption: "\u041D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C (\u043F\u0435\u0440\u0435\u0434\u043D\u0438\u0439 \u043F\u043B\u0430\u043D)",
  backgroundFalseOption: "false (\u043F\u0435\u0440\u0435\u0434\u043D\u0438\u0439 \u043F\u043B\u0430\u043D)",
  backgroundTrueOption: "true (\u0444\u043E\u043D)",
  maxRoundsHint: "\u041E\u0441\u0442\u0430\u0432\u044C\u0442\u0435 \u043F\u0443\u0441\u0442\u044B\u043C, \u0447\u0442\u043E\u0431\u044B \u0443\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u0433\u043B\u043E\u0431\u0430\u043B\u044C\u043D\u044B\u0439 \u043B\u0438\u043C\u0438\u0442 \u0440\u0430\u0443\u043D\u0434\u043E\u0432; \u0443\u043A\u0430\u0436\u0438\u0442\u0435 \u043F\u043E\u043B\u043E\u0436\u0438\u0442\u0435\u043B\u044C\u043D\u043E\u0435 \u0446\u0435\u043B\u043E\u0435.",
  maxRoundsPlaceholder: "\u0423\u043D\u0430\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u044C \u0433\u043B\u043E\u0431\u0430\u043B\u044C\u043D\u044B\u0439",
  saving: "\u0421\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435\u2026",
  unsavedChanges: "\u0415\u0441\u0442\u044C \u043D\u0435\u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F",
  noChanges: "\u0418\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439 \u043D\u0435\u0442",
  cancel: "\u041E\u0442\u043C\u0435\u043D\u0430",
  savePreset: "\u0421\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C \u043F\u0440\u0435\u0441\u0435\u0442",
  deleteConfirmTitle: (id) => `\u0423\u0434\u0430\u043B\u0438\u0442\u044C ${id}.md?`,
  displayNameConfirmTitle: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0435 \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u0435\u043C\u043E\u0433\u043E \u0438\u043C\u0435\u043D\u0438",
  discardConfirmTitle: "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u043D\u0435\u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u044B\u0435 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F?",
  closeLabel: "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u0435",
  confirmDelete: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u0435",
  confirmSave: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044C \u0438 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u044C",
  discardChanges: "\u041E\u0442\u043C\u0435\u043D\u0438\u0442\u044C \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F",
  deleteConfirmText: (id) => `\u0411\u0443\u0434\u0435\u0442 \u0443\u0434\u0430\u043B\u0451\u043D ${id}.md. \u0412\u0441\u0435 \u043F\u0440\u043E\u0444\u0438\u043B\u0438, \u0443\u043A\u0430\u0437\u044B\u0432\u0430\u044E\u0449\u0438\u0435 \u043D\u0430 \u044D\u0442\u043E\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433, \u043F\u043E\u0442\u0435\u0440\u044F\u044E\u0442 \u044D\u0442\u043E\u0442 \u043F\u0440\u0435\u0441\u0435\u0442; \u043F\u043E\u0441\u043B\u0435 \u0443\u0434\u0430\u043B\u0435\u043D\u0438\u044F \u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u0438\u0442\u044C \u0441\u043E \u0441\u0442\u0440\u0430\u043D\u0438\u0446\u044B \u043D\u0435\u043B\u044C\u0437\u044F.`,
  displayNameConfirmText: "\u0414\u043E\u0431\u0430\u0432\u043B\u0435\u043D\u0438\u0435, \u043E\u0447\u0438\u0441\u0442\u043A\u0430 \u0438\u043B\u0438 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0435 \u043E\u0442\u043E\u0431\u0440\u0430\u0436\u0430\u0435\u043C\u043E\u0433\u043E \u0438\u043C\u0435\u043D\u0438 \u0432\u043B\u0438\u044F\u0435\u0442 \u043D\u0430 \u043C\u0435\u0442\u043A\u0443, \u043F\u043E \u043A\u043E\u0442\u043E\u0440\u043E\u0439 \u043D\u0430\u0445\u043E\u0434\u044F\u0442\u0441\u044F \u0438\u0441\u0442\u043E\u0440\u0438\u0447\u0435\u0441\u043A\u0438\u0435 \u0437\u0430\u0434\u0430\u0447\u0438. \u0421\u0442\u0430\u0440\u044B\u0435 \u0437\u0430\u0434\u0430\u0447\u0438 \u043C\u043E\u0433\u0443\u0442 \u043F\u0435\u0440\u0435\u0441\u0442\u0430\u0442\u044C \u043F\u0440\u043E\u0434\u043E\u043B\u0436\u0430\u0442\u044C\u0441\u044F \u0438\u043B\u0438 \u0443\u0442\u043E\u0447\u043D\u044F\u0442\u044C\u0441\u044F \u043F\u043E name; \u0438\u0441\u0442\u043E\u0440\u0438\u044F \u043D\u0435 \u043C\u0438\u0433\u0440\u0438\u0440\u0443\u0435\u0442.",
  discardRefreshText: "\u041E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 \u043E\u0442\u0431\u0440\u043E\u0441\u0438\u0442 \u0442\u0435\u043A\u0443\u0449\u0438\u0439 \u0432\u0432\u043E\u0434 \u0438 \u043F\u0435\u0440\u0435\u0447\u0438\u0442\u0430\u0435\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433.",
  discardRepairText: "\u0422\u0435\u043A\u0443\u0449\u0438\u0439 \u0432\u0432\u043E\u0434 \u0444\u043E\u0440\u043C\u044B \u0431\u0443\u0434\u0435\u0442 \u043E\u0442\u0431\u0440\u043E\u0448\u0435\u043D, \u043E\u0442\u043A\u0440\u043E\u0435\u0442\u0441\u044F \u043F\u043E\u043B\u043D\u044B\u0439 \u0438\u0441\u0445\u043E\u0434\u043D\u0438\u043A, \u0441\u0447\u0438\u0442\u0430\u043D\u043D\u044B\u0439 \u043F\u0440\u0438 \u0447\u0442\u0435\u043D\u0438\u0438.",
  discardListText: "\u0412\u043E\u0437\u0432\u0440\u0430\u0442 \u043A \u0441\u043F\u0438\u0441\u043A\u0443 \u043E\u0442\u0431\u0440\u043E\u0441\u0438\u0442 \u0442\u0435\u043A\u0443\u0449\u0438\u0439 \u0432\u0432\u043E\u0434.",
  confirmTarget: (id) => `\u0426\u0435\u043B\u044C: ${id}.md`,
  deletedNotice: (id) => `\u0423\u0434\u0430\u043B\u0451\u043D ${id}.md`,
  savedNotice: (id) => `\u0421\u043E\u0445\u0440\u0430\u043D\u0451\u043D ${id}.md`,
  // Switch keys: English placeholders pending translation (per user decision).
  switchFollow: "Follow",
  switchFollows: (value) => `Follow \u00B7 ${value}`,
  switchSet: "Set",
  switchEnable: "Enable",
  switchEnableAria: (name, on) => `${on ? "Disable" : "Enable"} ${name}`,
  switchModel: "Model",
  switchThinking: "Thinking",
  switchDispatch: "Dispatch mode",
  switchResume: "Resume",
  switchRounds: "Round cap",
  switchForeground: "Foreground",
  switchBackground: "Background",
  switchResumeOn: "On",
  switchResumeOff: "Off",
  switchResumeAuto: "Auto",
  switchResumeOptIn: "Explicit resume only",
  switchNoCap: "Uncapped",
  switchNotApplicable: "Not applicable",
  switchFixed: "Fixed",
  switchSaving: "Saving\u2026",
  switchSaveFailed: (name, error) => `Failed to save switches for ${name}: ${error}`,
  switchUpdatedElsewhere: "Updated elsewhere",
  switchInvalid: (field, reason) => `Invalid ${field}: ${reason}`,
  switchAgyBusy: "agy still has a running task; stop it before disabling.",
  switchResumeBgHint: "Resume is not supported in background mode",
  switchBrokenHint: "File parse failed; only the enable switch can be changed",
  switchEffortUnsupported: (model) => `${model} does not support thinking levels`,
  switchEffectiveHint: "\u042D\u0444\u0444\u0435\u043A\u0442\u0438\u0432\u043D\u044B\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F \u0432\u044B\u0447\u0438\u0441\u043B\u044F\u044E\u0442\u0441\u044F \u043E\u0442\u043D\u043E\u0441\u0438\u0442\u0435\u043B\u044C\u043D\u043E \u0440\u0430\u0431\u043E\u0447\u0435\u0433\u043E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0441\u0435\u0440\u0432\u0438\u0441\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0446\u0435\u0441\u0441\u0430",
  switchOverrideTitle: "\u0412\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0435 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u043F\u0435\u0440\u0435\u043E\u043F\u0440\u0435\u0434\u0435\u043B\u044F\u044E\u0442 \u044D\u0442\u0443 \u0444\u043E\u0440\u043C\u0443",
  switchOverrideHint: (follow) => `\u0412\u043E \u0432\u0440\u0435\u043C\u044F \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D\u0438\u044F \u043F\u0440\u0438\u043E\u0440\u0438\u0442\u0435\u0442 \u0443 \u0432\u0441\u0442\u0440\u043E\u0435\u043D\u043D\u044B\u0445 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0435\u0439 \u043D\u0430 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0435; \u044D\u0442\u0430 \u0444\u043E\u0440\u043C\u0430 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0435\u0442 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u044B\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F .md. \u0427\u0442\u043E\u0431\u044B \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u044F \u0437\u0434\u0435\u0441\u044C \u0432\u0441\u0442\u0443\u043F\u0438\u043B\u0438 \u0432 \u0441\u0438\u043B\u0443, \u0441\u043D\u0430\u0447\u0430\u043B\u0430 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442\u0435 \u0438\u0445, \u0437\u0430\u0442\u0435\u043C \u0432\u0435\u0440\u043D\u0438\u0442\u0435 \u0441\u043E\u043E\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u044E\u0449\u0438\u0439 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u044C \u043D\u0430 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0435 \u0432 \u0441\u043F\u0438\u0441\u043A\u0435 \u0432 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u00AB${follow}\u00BB.`,
  copyOverrideNoteTitle: "\u041F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430 \u043D\u0435 \u043A\u043E\u043F\u0438\u0440\u0443\u044E\u0442\u0441\u044F",
  copyOverrideNoteHint: "\u041F\u0435\u0440\u0435\u0447\u0438\u0441\u043B\u0435\u043D\u043D\u044B\u0435 \u043D\u0438\u0436\u0435 \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0438 \u0434\u0435\u0439\u0441\u0442\u0432\u0443\u044E\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u043D\u0430 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430; \u0432 .md \u043A\u043E\u043F\u0438\u0438 \u043F\u043E\u043F\u0430\u0434\u0443\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u044B\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F \u0438\u0437 \u044D\u0442\u043E\u0439 \u0444\u043E\u0440\u043C\u044B. \u0427\u0442\u043E\u0431\u044B \u0437\u0430\u0434\u0430\u0442\u044C \u0442\u0435 \u0436\u0435 \u043F\u0435\u0440\u0435\u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u044F, \u043D\u0430\u0441\u0442\u0440\u043E\u0439\u0442\u0435 \u0438\u0445 \u043D\u0430 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0435 \u043A\u043E\u043F\u0438\u0438 \u043F\u043E\u0441\u043B\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F.",
  modelProfileNoteTitle: "\u0414\u0435\u0439\u0441\u0442\u0432\u0443\u0435\u0442 \u043F\u0435\u0440\u0435\u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u0438\u0435 \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u043C\u043E\u0434\u0435\u043B\u0438",
  modelProfileNoteHint: "\u042D\u0442\u043E \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0437\u0430\u043A\u0440\u0435\u043F\u043B\u0435\u043D\u043E \u043F\u0440\u043E\u0444\u0438\u043B\u0435\u043C \u0440\u0430\u0431\u043E\u0447\u0435\u0439 \u043E\u0431\u043B\u0430\u0441\u0442\u0438 (.dsh-profile); \u043F\u0435\u0440\u0435\u043A\u043B\u044E\u0447\u0430\u0442\u0435\u043B\u0438 \u043A\u0430\u0440\u0442\u043E\u0447\u043A\u0438 \u0432\u0441\u0451 \u0440\u0430\u0432\u043D\u043E \u043F\u0440\u0438\u043E\u0440\u0438\u0442\u0435\u0442\u043D\u0435\u0435, \u0430 \u044D\u0442\u0430 \u0444\u043E\u0440\u043C\u0430 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0435\u0442 \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u044B\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F .md.",
  copyProfileNoteTitle: "\u041F\u0440\u0438\u0432\u044F\u0437\u043A\u0430 \u043C\u043E\u0434\u0435\u043B\u0438 profile \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430 \u043D\u0435 \u043A\u043E\u043F\u0438\u0440\u0443\u0435\u0442\u0441\u044F",
  copyProfileNoteHint: "\u041F\u0440\u0438\u0432\u0435\u0434\u0451\u043D\u043D\u044B\u0435 \u043D\u0438\u0436\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F profile \u043E\u043F\u0438\u0441\u044B\u0432\u0430\u044E\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430; \u043A\u043E\u043F\u0438\u044F \u043F\u043E\u043B\u0443\u0447\u0430\u0435\u0442 \u043D\u043E\u0432\u043E\u0435 \u0438\u043C\u044F \u0438 \u043D\u0435 \u043D\u0430\u0441\u043B\u0435\u0434\u0443\u0435\u0442 \u043F\u0440\u0438\u0432\u044F\u0437\u043A\u0443 .dsh-profile \u0438\u0441\u0445\u043E\u0434\u043D\u043E\u0433\u043E \u0430\u0433\u0435\u043D\u0442\u0430. \u042D\u0442\u0430 \u0444\u043E\u0440\u043C\u0430 \u0440\u0435\u0434\u0430\u043A\u0442\u0438\u0440\u0443\u0435\u0442 \u043B\u0438\u0448\u044C \u0440\u0435\u0437\u0435\u0440\u0432\u043D\u044B\u0435 \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F .md \u043A\u043E\u043F\u0438\u0438."
};
var en = {
  titles: { create: "New Sub-agent", copy: "Copy Sub-agent", edit: "Edit Sub-agent", repair: "Repair Source" },
  labels: { name: "Internal Name", display_name: "Display Name", description: "Responsibilities", model: "Model", thinking: "Thinking", deep: "Depth", background: "Background", maxRounds: "Max Rounds", body: "System Prompt", source: "Full Source Markdown" },
  backToList: "Back to list",
  agentsTitle: "Sub-agents",
  copiedFrom: (id) => `Copied from ${id}.md; saved as a new file.`,
  refreshing: "Refreshing\u2026",
  refresh: "Refresh",
  createAgent: "New Sub-agent",
  directory: (path) => `Directory: ${path}`,
  directoryHint: "Profiles pointing at this directory share presets. Changes apply to future calls; already-running tasks keep their original prompt.",
  errorActionIncomplete: "Operation not completed",
  errorReadFailed: "Read failed",
  checkField: (label) => `Check ${label}`,
  goToRepair: "Go to source repair",
  loadingPresets: "Reading preset directory\u2026",
  refreshFailed: (hasList) => `Failed to read the latest catalog. Check the error above and refresh${hasList ? "; the previous list is kept below." : "."}`,
  emptyTitle: "No sub-agents in this directory yet",
  emptyHint: "Create a sub-agent and fill in its responsibilities and system prompt.",
  inheritDefault: "Inherit default",
  inheritDefaultRoute: (route) => `Inherit default (${route})`,
  inheritDefaultWithNote: (note) => `Inherit default${note}`,
  thinkingHint: "Leave empty to inherit the deployment's thinking settings.",
  thinkingHintEfforts: (efforts) => `Leave empty to inherit the deployment's thinking settings. Available for the current model: ${efforts}.`,
  thinkingInheritDeployment: "Inherit the deployment's thinking settings",
  thinkingUnlisted: (id) => `${id} (not listed)`,
  thinkingUnsupportedOption: "No thinking levels supported (inherit/off)",
  thinkingUnsupportedValue: (id) => `${id} (unsupported by this model)`,
  thinkingUnsupportedHint: (model) => `The current model (${model}) does not support thinking settings.`,
  thinkingLoading: "Loading available thinking levels\u2026",
  thinkingFallbackHint: "Model not found in the catalog; standard thinking levels are offered.",
  statusBadgeError: "File error",
  statusBadgeReady: "Ready",
  statusBadgeRaw: "Raw source edit",
  editAria: (id, isError) => `${isError ? "Repair" : "Edit"} ${id}`,
  copyAria: (id) => `Copy ${id}`,
  deleteAria: (id) => `Delete ${id}.md`,
  copyAction: "Copy",
  editAction: "Edit",
  deleteAction: "Delete",
  parseError: "Configuration parse error",
  descriptionEmpty: "No responsibilities provided",
  unstructuredNotice: "This file must be edited as raw source to preserve its structure.",
  modelRouteTitle: (value) => `Model route: ${value}`,
  modelChipLabel: "Model: ",
  thinkingChipTitle: (value) => `Thinking: ${value}`,
  thinkingChipLabel: "Thinking: ",
  backgroundContinuousTitle: "Continuous background session",
  backgroundOnceTitle: "One-shot foreground run",
  backgroundContinuous: "Background, continuous",
  backgroundForeground: "Foreground",
  deepLeafTitle: "Leaf node: dispatching sub-agents is forbidden",
  deepDispatchTitle: (depth) => `Dispatch depth: ${depth}`,
  deepLeaf: "Leaf (no dispatch)",
  deepValue: (depth) => `Depth: ${depth}`,
  roundsTitle: (rounds) => `Max rounds per session: ${rounds}`,
  roundsValue: (rounds) => `Limit: ${rounds}`,
  nameHintEditable: "The new file name equals the internal name; use a safe, unique name.",
  nameHintFixed: "The internal name is fixed to the current file identifier and cannot be renamed by editing or repair.",
  diagnosticTitle: "Original file diagnostics",
  sourceHint: (id) => `Contains frontmatter and the system prompt. name is corrected to ${id}; saving validates by the same rule.`,
  displayNameHint: "Can be left empty to use the internal name as the display label. Changing an existing display name warns about the impact on historical tasks.",
  descriptionHint: "A one-line description of responsibilities used to help pick a suitable sub-agent.",
  customModelHint: "Enter a custom provider/model route (for example openai/gpt-6.1-sol) or leave empty to inherit the default.",
  customModelPlaceholder: "For example: openai/gpt-6.1-sol",
  selectFromList: "Select from list",
  catalogModelHint: "Choose from models enabled in the current deployment; leave empty to inherit the default.",
  notInCatalogGroup: "Current setting / not in catalog",
  customInputOption: "Custom input\u2026",
  customInputButton: "Custom input",
  loadingCatalog: "Loading model catalog\u2026",
  catalogError: (error) => `Failed to load the model catalog: ${error}`,
  catalogErrorHint: "The current model value is kept; a custom route can still be used.",
  retryCatalog: "Retry catalog load",
  catalogFailure: (name, message) => `Model catalog ${name}: ${message}`,
  bodyHint: "Used verbatim as the system prompt; Markdown is supported.",
  advancedTitle: "Advanced settings",
  deepHint: "Leave empty to keep the default depth 1; 0 forbids this agent from dispatching sub-agents.",
  deepPlaceholder: "Inherit (1)",
  backgroundHint: "Leave empty to keep the default foreground; true means a continuous background session.",
  backgroundInheritOption: "Inherit (foreground)",
  backgroundFalseOption: "false (foreground)",
  backgroundTrueOption: "true (background)",
  maxRoundsHint: "Leave empty to inherit the global round limit; enter a positive integer.",
  maxRoundsPlaceholder: "Inherit global",
  saving: "Saving\u2026",
  unsavedChanges: "Unsaved changes",
  noChanges: "No changes",
  cancel: "Cancel",
  savePreset: "Save preset",
  deleteConfirmTitle: (id) => `Delete ${id}.md?`,
  displayNameConfirmTitle: "Confirm display name change",
  discardConfirmTitle: "Discard unsaved changes?",
  closeLabel: "Cancel confirmation",
  confirmDelete: "Confirm delete",
  confirmSave: "Confirm and save",
  discardChanges: "Discard changes",
  deleteConfirmText: (id) => `${id}.md will be deleted. Every profile pointing at this directory loses this preset; it cannot be restored from this page after deletion.`,
  displayNameConfirmText: "Adding, clearing or changing the display name changes the label used to find historical tasks. Old tasks may no longer be continued or followed up by name; history is not migrated.",
  discardRefreshText: "Refreshing discards the current input and re-reads the directory.",
  discardRepairText: "The current form input will be discarded and the full source read at load time will open.",
  discardListText: "Returning to the list discards the current input.",
  confirmTarget: (id) => `Target: ${id}.md`,
  deletedNotice: (id) => `Deleted ${id}.md`,
  savedNotice: (id) => `Saved ${id}.md`,
  switchFollow: "Follow",
  switchFollows: (value) => `Follow \u00B7 ${value}`,
  switchSet: "Set",
  switchEnable: "Enable",
  switchEnableAria: (name, on) => `${on ? "Disable" : "Enable"} ${name}`,
  switchModel: "Model",
  switchThinking: "Thinking",
  switchDispatch: "Dispatch mode",
  switchResume: "Resume",
  switchRounds: "Round cap",
  switchForeground: "Foreground",
  switchBackground: "Background",
  switchResumeOn: "On",
  switchResumeOff: "Off",
  switchResumeAuto: "Auto",
  switchResumeOptIn: "Explicit resume only",
  switchNoCap: "Uncapped",
  switchNotApplicable: "Not applicable",
  switchFixed: "Fixed",
  switchSaving: "Saving\u2026",
  switchSaveFailed: (name, error) => `Failed to save switches for ${name}: ${error}`,
  switchUpdatedElsewhere: "Updated elsewhere",
  switchInvalid: (field, reason) => `Invalid ${field}: ${reason}`,
  switchAgyBusy: "agy still has a running task; stop it before disabling.",
  switchResumeBgHint: "Resume is not supported in background mode",
  switchBrokenHint: "File parse failed; only the enable switch can be changed",
  switchEffortUnsupported: (model) => `${model} does not support thinking levels`,
  switchEffectiveHint: "Effective values are computed relative to the service process working directory",
  switchOverrideTitle: "Inline switches are overriding this form",
  switchOverrideHint: (follow) => `Inline switches on the card win at runtime; this form edits the .md fallback values. To make changes here effective, save them first, then set the matching inline switch back to "${follow}" on the card in the list view.`,
  copyOverrideNoteTitle: "Inline switches on the source agent are not copied",
  copyOverrideNoteHint: "The inline switches below apply only to the source agent; the copy's .md carries only the fallback values from this form. To apply the same overrides, set them on the copy's card after saving.",
  modelProfileNoteTitle: "A model profile override is active",
  modelProfileNoteHint: "This value comes from the profile pinned by the workspace .dsh-profile file; card switches still take precedence, and this form edits the .md fallback values.",
  copyProfileNoteTitle: "The source agent's model profile pin is not copied",
  copyProfileNoteHint: "The profile values below only describe the source agent's runtime state; the copy gets a new name and does not inherit the source's .dsh-profile pin. This form edits only the copy's .md fallback values."
};
var es = {
  titles: { create: "Nuevo subagente", copy: "Copiar subagente", edit: "Editar subagente", repair: "Reparar fuente" },
  labels: { name: "Nombre interno", display_name: "Nombre visible", description: "Funciones", model: "Modelo", thinking: "Razonamiento", deep: "Profundidad", background: "Segundo plano", maxRounds: "L\u00EDmite de rondas", body: "Prompt de sistema", source: "Markdown fuente completo" },
  backToList: "Volver a la lista",
  agentsTitle: "Subagentes",
  copiedFrom: (id) => `Copiado de ${id}.md; se guardar\u00E1 como un archivo nuevo.`,
  refreshing: "Actualizando\u2026",
  refresh: "Actualizar",
  createAgent: "Nuevo subagente",
  directory: (path) => `Directorio: ${path}`,
  directoryHint: "Los perfiles que apuntan a este directorio comparten los preajustes. Los cambios se aplican a las pr\u00F3ximas llamadas; las tareas que ya est\u00E1n en marcha conservan su prompt original.",
  errorActionIncomplete: "La operaci\u00F3n no se ha completado",
  errorReadFailed: "Error de lectura",
  checkField: (label) => `Revisar ${label}`,
  goToRepair: "Ir a reparar la fuente",
  loadingPresets: "Leyendo el directorio de preajustes\u2026",
  refreshFailed: (hasList) => `No se ha podido leer el cat\u00E1logo m\u00E1s reciente. Revisa el error de arriba y vuelve a actualizar${hasList ? "; debajo se mantiene la lista anterior." : "."}`,
  emptyTitle: "Todav\u00EDa no hay subagentes en este directorio",
  emptyHint: "Crea un subagente y rellena sus funciones y su prompt de sistema.",
  inheritDefault: "Heredar el predeterminado",
  inheritDefaultRoute: (route) => `Heredar el predeterminado (${route})`,
  inheritDefaultWithNote: (note) => `Heredar el predeterminado${note}`,
  thinkingHint: "D\u00E9jalo vac\u00EDo para heredar los ajustes de razonamiento del despliegue.",
  thinkingHintEfforts: (efforts) => `D\u00E9jalo vac\u00EDo para heredar los ajustes de razonamiento del despliegue. Disponibles para el modelo actual: ${efforts}.`,
  thinkingInheritDeployment: "Heredar los ajustes de razonamiento del despliegue",
  thinkingUnlisted: (id) => `${id} (no est\u00E1 en la lista)`,
  thinkingUnsupportedOption: "No admite niveles de razonamiento (heredar/desactivado)",
  thinkingUnsupportedValue: (id) => `${id} (este modelo no lo admite)`,
  thinkingUnsupportedHint: (model) => `El modelo actual (${model}) no admite ajustes de razonamiento.`,
  thinkingLoading: "Cargando los niveles de razonamiento disponibles\u2026",
  thinkingFallbackHint: "El modelo no est\u00E1 en el cat\u00E1logo; se ofrecen los niveles de razonamiento est\u00E1ndar.",
  statusBadgeError: "Error en el archivo",
  statusBadgeReady: "Listo",
  statusBadgeRaw: "Edici\u00F3n de la fuente",
  editAria: (id, isError) => `${isError ? "Reparar" : "Editar"} ${id}`,
  copyAria: (id) => `Copiar ${id}`,
  deleteAria: (id) => `Eliminar ${id}.md`,
  copyAction: "Copiar",
  editAction: "Editar",
  deleteAction: "Eliminar",
  parseError: "Error al analizar la configuraci\u00F3n",
  descriptionEmpty: "Sin funciones indicadas",
  unstructuredNotice: "Este archivo debe editarse como fuente para conservar su estructura.",
  modelRouteTitle: (value) => `Ruta del modelo: ${value}`,
  modelChipLabel: "Modelo: ",
  thinkingChipTitle: (value) => `Razonamiento: ${value}`,
  thinkingChipLabel: "Razonamiento: ",
  backgroundContinuousTitle: "Sesi\u00F3n continua en segundo plano",
  backgroundOnceTitle: "Ejecuci\u00F3n puntual en primer plano",
  backgroundContinuous: "Segundo plano, continua",
  backgroundForeground: "Primer plano",
  deepLeafTitle: "Nodo hoja: no puede lanzar subagentes",
  deepDispatchTitle: (depth) => `Profundidad de lanzamiento: ${depth}`,
  deepLeaf: "Hoja (sin lanzamientos)",
  deepValue: (depth) => `Profundidad: ${depth}`,
  roundsTitle: (rounds) => `M\u00E1ximo de rondas por sesi\u00F3n: ${rounds}`,
  roundsValue: (rounds) => `L\u00EDmite: ${rounds}`,
  nameHintEditable: "El nombre del archivo nuevo ser\u00E1 el nombre interno; usa un nombre seguro y \u00FAnico.",
  nameHintFixed: "El nombre interno est\u00E1 ligado al identificador del archivo actual y no se puede cambiar al editar ni al reparar.",
  diagnosticTitle: "Diagn\u00F3stico del archivo original",
  sourceHint: (id) => `Contiene el frontmatter y el prompt de sistema. name se corrige a ${id}; al guardar se valida con la misma regla.`,
  displayNameHint: "Puedes dejarlo vac\u00EDo para usar el nombre interno como etiqueta. Si cambias un nombre visible existente, se te avisar\u00E1 de c\u00F3mo afecta a las tareas anteriores.",
  descriptionHint: "Descripci\u00F3n de una l\u00EDnea de sus funciones, que ayuda a elegir el subagente adecuado.",
  customModelHint: "Introduce una ruta provider/model personalizada (por ejemplo, openai/gpt-6.1-sol) o d\u00E9jalo vac\u00EDo para heredar el predeterminado.",
  customModelPlaceholder: "Por ejemplo: openai/gpt-6.1-sol",
  selectFromList: "Elegir de la lista",
  catalogModelHint: "Elige uno de los modelos activados en el despliegue actual; d\u00E9jalo vac\u00EDo para heredar el predeterminado.",
  notInCatalogGroup: "Ajuste actual / no est\u00E1 en el cat\u00E1logo",
  customInputOption: "Valor personalizado\u2026",
  customInputButton: "Valor personalizado",
  loadingCatalog: "Cargando el cat\u00E1logo de modelos\u2026",
  catalogError: (error) => `No se ha podido cargar el cat\u00E1logo de modelos: ${error}`,
  catalogErrorHint: "Se conserva el valor actual del modelo; puedes seguir usando una ruta personalizada.",
  retryCatalog: "Volver a cargar el cat\u00E1logo",
  catalogFailure: (name, message) => `Cat\u00E1logo de modelos ${name}: ${message}`,
  bodyHint: "Se usa literalmente como prompt de sistema; admite Markdown.",
  advancedTitle: "Ajustes avanzados",
  deepHint: "D\u00E9jalo vac\u00EDo para mantener la profundidad predeterminada 1; 0 impide que este agente lance subagentes.",
  deepPlaceholder: "Heredar (1)",
  backgroundHint: "D\u00E9jalo vac\u00EDo para mantener el primer plano predeterminado; true significa una sesi\u00F3n continua en segundo plano.",
  backgroundInheritOption: "Heredar (primer plano)",
  backgroundFalseOption: "false (primer plano)",
  backgroundTrueOption: "true (segundo plano)",
  maxRoundsHint: "D\u00E9jalo vac\u00EDo para heredar el l\u00EDmite global de rondas; introduce un entero positivo.",
  maxRoundsPlaceholder: "Heredar el global",
  saving: "Guardando\u2026",
  unsavedChanges: "Cambios sin guardar",
  noChanges: "Sin cambios",
  cancel: "Cancelar",
  savePreset: "Guardar preajuste",
  deleteConfirmTitle: (id) => `\u00BFEliminar ${id}.md?`,
  displayNameConfirmTitle: "Confirmar el cambio de nombre visible",
  discardConfirmTitle: "\u00BFDescartar los cambios sin guardar?",
  closeLabel: "Cancelar la confirmaci\u00F3n",
  confirmDelete: "Confirmar eliminaci\u00F3n",
  confirmSave: "Confirmar y guardar",
  discardChanges: "Descartar cambios",
  deleteConfirmText: (id) => `Se eliminar\u00E1 ${id}.md. Todos los perfiles que apuntan a este directorio perder\u00E1n este preajuste; una vez eliminado, no se puede restaurar desde esta p\u00E1gina.`,
  displayNameConfirmText: "A\u00F1adir, vaciar o cambiar el nombre visible cambia la etiqueta con la que se encuentran las tareas anteriores. Puede que las tareas antiguas ya no se puedan continuar ni recibir preguntas de seguimiento por nombre; el historial no se migra.",
  discardRefreshText: "Al actualizar se descarta lo introducido y se vuelve a leer el directorio.",
  discardRepairText: "Se descartar\u00E1 lo introducido en el formulario y se abrir\u00E1 la fuente completa le\u00EDda al cargar.",
  discardListText: "Al volver a la lista se descarta lo introducido.",
  confirmTarget: (id) => `Destino: ${id}.md`,
  deletedNotice: (id) => `Se ha eliminado ${id}.md`,
  savedNotice: (id) => `Se ha guardado ${id}.md`,
  // Switch keys: English placeholders pending translation (per user decision).
  switchFollow: "Follow",
  switchFollows: (value) => `Follow \u00B7 ${value}`,
  switchSet: "Set",
  switchEnable: "Enable",
  switchEnableAria: (name, on) => `${on ? "Disable" : "Enable"} ${name}`,
  switchModel: "Model",
  switchThinking: "Thinking",
  switchDispatch: "Dispatch mode",
  switchResume: "Resume",
  switchRounds: "Round cap",
  switchForeground: "Foreground",
  switchBackground: "Background",
  switchResumeOn: "On",
  switchResumeOff: "Off",
  switchResumeAuto: "Auto",
  switchResumeOptIn: "Explicit resume only",
  switchNoCap: "Uncapped",
  switchNotApplicable: "Not applicable",
  switchFixed: "Fixed",
  switchSaving: "Saving\u2026",
  switchSaveFailed: (name, error) => `Failed to save switches for ${name}: ${error}`,
  switchUpdatedElsewhere: "Updated elsewhere",
  switchInvalid: (field, reason) => `Invalid ${field}: ${reason}`,
  switchAgyBusy: "agy still has a running task; stop it before disabling.",
  switchResumeBgHint: "Resume is not supported in background mode",
  switchBrokenHint: "File parse failed; only the enable switch can be changed",
  switchEffortUnsupported: (model) => `${model} does not support thinking levels`,
  switchEffectiveHint: "Effective values are computed relative to the service process working directory",
  switchOverrideTitle: "Inline switches are overriding this form",
  switchOverrideHint: (follow) => `Inline switches on the card win at runtime; this form edits the .md fallback values. To make changes here effective, save them first, then set the matching inline switch back to "${follow}" on the card in the list view.`,
  copyOverrideNoteTitle: "Los interruptores del agente origen no se copian",
  copyOverrideNoteHint: "Los interruptores indicados a continuaci\u00F3n se aplican solo al agente origen; el .md de la copia lleva \u00FAnicamente los valores de respaldo de este formulario. Para aplicar las mismas anulaciones, config\u00FAralas en la tarjeta de la copia despu\u00E9s de guardar.",
  modelProfileNoteTitle: "Hay una anulaci\u00F3n de perfil de modelo activa",
  modelProfileNoteHint: "Este valor viene del perfil fijado por el archivo .dsh-profile del espacio de trabajo; los interruptores de la tarjeta siguen teniendo prioridad y este formulario edita los valores de respaldo del .md.",
  copyProfileNoteTitle: "La fijaci\u00F3n de perfil de modelo del agente original no se copia",
  copyProfileNoteHint: "Los valores de perfil de abajo solo describen el estado de ejecuci\u00F3n del agente original; la copia recibe un nombre nuevo y no hereda la fijaci\u00F3n .dsh-profile del original. Este formulario edita \u00FAnicamente los valores de respaldo del .md de la copia."
};
var tables = { zh, en, ru, es };
function stringsFor(lang) {
  return lang && LANGUAGES.includes(lang) ? tables[lang] : tables.zh;
}
var agyZh = {
  tabPresets: "\u5B50\u667A\u80FD\u4F53",
  tabAgy: "\u5916\u90E8\u4EFB\u52A1",
  title: "\u5916\u90E8\u4EFB\u52A1",
  description: "\u5F53\u524D\u4F1A\u8BDD\u7684\u5916\u90E8\u6210\u5458\uFF1B\u72B6\u6001\u7531\u76EE\u5F55\u4E0E\u7236\u4F1A\u8BDD\u7ED3\u7B97\u6D88\u606F\u63A8\u65AD\uFF0C\u505C\u6B62\u76F4\u63A5\u4F5C\u7528\u4E8E\u5916\u90E8\u8FDB\u7A0B\u3002",
  refresh: "\u5237\u65B0",
  refreshing: "\u5237\u65B0\u4E2D\u2026",
  emptyTitle: "\u5F53\u524D\u4F1A\u8BDD\u6CA1\u6709 agy \u5916\u90E8\u4EFB\u52A1",
  emptyHint: "\u8C03\u7528 agy \u540E\u8FD9\u91CC\u4F1A\u51FA\u73B0\u5BF9\u5E94\u7684\u4E00\u884C\u3002",
  tokens: "tokens \u603B\u6570",
  toolCalls: "\u5DE5\u5177\u8C03\u7528",
  model: "\u6A21\u578B",
  thinking: "\u6863\u4F4D",
  elapsed: "\u8017\u65F6",
  defaultValue: "\u7F3A\u7701",
  fallback: "\u2014",
  viewResult: "\u67E5\u770B\u7ED3\u679C",
  viewDetails: "\u67E5\u770B\u8BE6\u60C5",
  collapse: "\u6536\u8D77",
  shownAfterSettlement: "\u7ED3\u7B97\u540E\u663E\u793A",
  noSettlementDetails: "\u65E0\u8BE6\u60C5\u5185\u5BB9",
  unknownClosed: "\u672A\u6536\u5230\u7ED3\u7B97\uFF0C\u7236\u4F1A\u8BDD\u53EF\u80FD\u5DF2\u5173\u95ED\u3002",
  unknownOutsideHistory: "\u7ED3\u7B97\u8BB0\u5F55\u4E0D\u5728\u5DF2\u52A0\u8F7D\u7684\u5386\u53F2\u91CC\uFF0C\u72B6\u6001\u672A\u77E5\u3002",
  stop: "\u505C\u6B62",
  stopping: "\u505C\u6B62\u4E2D\u2026",
  stopAria: (label) => `\u505C\u6B62 ${label}`,
  outcome: { running: "\u8FD0\u884C\u4E2D", completed: "\u5DF2\u5B8C\u6210", failed: "\u5931\u8D25", cancelled: "\u5DF2\u53D6\u6D88", unknown: "\u72B6\u6001\u672A\u77E5" },
  justNow: "\u521A\u521A\u521B\u5EFA",
  agoMinutes: (count) => `${count} \u5206\u949F\u524D\u521B\u5EFA`,
  agoHours: (count) => `${count} \u5C0F\u65F6\u524D\u521B\u5EFA`,
  agoDays: (count) => `${count} \u5929\u524D\u521B\u5EFA`,
  stopAccepted: (label) => `\u5DF2\u5411 ${label} \u53D1\u9001\u505C\u6B62\u4FE1\u53F7\u3002`,
  stopFailed: (label, error) => `\u505C\u6B62 ${label} \u5931\u8D25\uFF1A${error || "\u672A\u77E5\u9519\u8BEF"}`,
  settlementFailed: (error) => `\u7ED3\u7B97\u6D88\u606F\u8BFB\u53D6\u5931\u8D25\uFF1A${error}`
};
var agyEn = {
  tabPresets: "Subagents",
  tabAgy: "External tasks",
  title: "External tasks",
  description: "External members of the current Session; status is inferred from the catalog and parent settlement notices, and stop reaches the external process.",
  refresh: "Refresh",
  refreshing: "Refreshing\u2026",
  emptyTitle: "No agy external tasks in this Session",
  emptyHint: "A row appears here after you dispatch agy.",
  tokens: "Tokens",
  toolCalls: "Tool calls",
  model: "Model",
  thinking: "Thinking",
  elapsed: "Elapsed",
  defaultValue: "Default",
  fallback: "\u2014",
  viewResult: "View result",
  viewDetails: "View details",
  collapse: "Collapse",
  shownAfterSettlement: "Shown after settlement",
  noSettlementDetails: "No settlement details",
  unknownClosed: "No settlement was received; the parent Session may be closed.",
  unknownOutsideHistory: "The settlement is outside the loaded history, so the status is unknown.",
  stop: "Stop",
  stopping: "Stopping\u2026",
  stopAria: (label) => `Stop ${label}`,
  outcome: { running: "Running", completed: "Completed", failed: "Failed", cancelled: "Cancelled", unknown: "Status unknown" },
  justNow: "Created just now",
  agoMinutes: (count) => `Created ${count} min ago`,
  agoHours: (count) => `Created ${count} h ago`,
  agoDays: (count) => `Created ${count} d ago`,
  stopAccepted: (label) => `Stop signal sent to ${label}.`,
  stopFailed: (label, error) => `Failed to stop ${label}: ${error || "unknown error"}`,
  settlementFailed: (error) => `Could not read settlement notices: ${error}`
};
var agyRu = { ...agyEn };
var agyEs = { ...agyEn };
var agyTables = { zh: agyZh, en: agyEn, ru: agyRu, es: agyEs };
function agyStringsFor(lang) {
  return lang && LANGUAGES.includes(lang) ? agyTables[lang] : agyZh;
}
var panelVisibilityZh = {
  tabLabel: "\u5B50\u667A\u80FD\u4F53\u9762\u677F",
  hidePresetsTitle: "\u9690\u85CF\u300C\u5B50\u667A\u80FD\u4F53\u300Dtab",
  hidePresetsDesc: "\u5373\u65F6\u751F\u6548\uFF1B\u5BF9\u5E94\u914D\u7F6E\u952E hidePresetsEntry\uFF08\u9ED8\u8BA4 false\uFF09\u3002",
  hideAgyTitle: "\u9690\u85CF\u300C\u5916\u90E8\u4EFB\u52A1\u300Dtab",
  hideAgyDesc: "\u5373\u65F6\u751F\u6548\uFF1B\u5BF9\u5E94\u914D\u7F6E\u952E hideAgyEntry\uFF08\u9ED8\u8BA4 false\uFF09\u3002",
  maxRowsTitle: "\u72B6\u6001\u6761\u6700\u591A\u663E\u793A\u51E0\u4E2A\u5B50\u4EE3\u7406",
  maxRowsDesc: "\u8D85\u51FA\u90E8\u5206\u6298\u53E0\u4E3A\u300C+N\u300D\uFF1B\u5BF9\u5E94\u914D\u7F6E\u952E widgetMaxRows\uFF08\u9ED8\u8BA4 3\uFF0C\u8303\u56F4 1\u201310\uFF09\u3002",
  disabledHint: "\u914D\u7F6E\u5C1A\u672A\u5C31\u7EEA\u6216\u4E0D\u53EF\u5199\uFF0C\u5F00\u5173\u6682\u4E0D\u53EF\u7528\u3002",
  writeFailed: "\u5199\u5165\u5931\u8D25\uFF0C\u5F00\u5173\u5DF2\u6062\u590D\u4E3A\u914D\u7F6E\u503C\u3002\u8BF7\u91CD\u8BD5\u3002"
};
var panelVisibilityEn = {
  tabLabel: "Subagent panel",
  hidePresetsTitle: 'Hide the "Subagents" tab',
  hidePresetsDesc: "Applies immediately; config key hidePresetsEntry (default false).",
  hideAgyTitle: 'Hide the "External tasks" tab',
  hideAgyDesc: "Applies immediately; config key hideAgyEntry (default false).",
  maxRowsTitle: "Subagent rows shown in the dock",
  maxRowsDesc: 'Extra rows collapse into "+N"; config key widgetMaxRows (default 3, range 1\u201310).',
  disabledHint: "Settings are not ready or writable; the switches are disabled.",
  writeFailed: "Write failed; the switch was restored to its configured value. Please retry."
};
var panelVisibilityRu = { ...panelVisibilityEn };
var panelVisibilityEs = { ...panelVisibilityEn };
var panelVisibilityTables = {
  zh: panelVisibilityZh,
  en: panelVisibilityEn,
  ru: panelVisibilityRu,
  es: panelVisibilityEs
};
function panelVisibilityStringsFor(lang) {
  return lang && LANGUAGES.includes(lang) ? panelVisibilityTables[lang] : panelVisibilityZh;
}

// src/client/presets-state.ts
var CLIENT_SWITCH_KEYS = ["enable", "model", "thinking", "dispatch", "resume", "maxRounds"];
function switchDisableRules(input) {
  const disabled = {
    enable: false,
    model: false,
    thinking: false,
    dispatch: false,
    resume: false,
    maxRounds: false
  };
  const reasons = [];
  const { brokenFile, catalogStatus, effortsSupported, effectiveDispatch, saving, fixed } = input;
  if (saving === true) {
    for (const key of CLIENT_SWITCH_KEYS) disabled[key] = true;
    reasons.push("saving");
  }
  if (brokenFile === true) {
    for (const key of CLIENT_SWITCH_KEYS) if (key !== "enable") disabled[key] = true;
    reasons.push("broken");
  }
  if (catalogStatus === "loading" || catalogStatus === "error") {
    disabled.model = true;
    reasons.push("catalog");
  }
  const thinkingFollowOnly = effortsSupported === false;
  if (thinkingFollowOnly) reasons.push("efforts");
  if (effectiveDispatch === "background") {
    disabled.resume = true;
    reasons.push("background");
  }
  if (fixed !== void 0) {
    for (const key of CLIENT_SWITCH_KEYS) if (fixed[key] === true) disabled[key] = true;
    if (CLIENT_SWITCH_KEYS.some((key) => fixed[key] === true)) reasons.push("fixed");
  }
  return { disabled, thinkingFollowOnly, reasons };
}
var emptySwitchRecord = () => ({ confirmed: {}, pending: [], updatedElsewhere: false });
function visibleSwitches(record) {
  let values = { ...record.confirmed };
  for (const patch of record.pending) values = { ...values, ...patch };
  return values;
}
function switchView(record) {
  return {
    values: visibleSwitches(record),
    pending: [...record.pending],
    saving: record.pending.length > 0,
    ...record.effective === void 0 ? {} : { effective: record.effective },
    updatedElsewhere: record.updatedElsewhere,
    ...record.failure === void 0 ? {} : { failure: record.failure },
    ...record.serverRevision === void 0 ? {} : { serverRevision: record.serverRevision }
  };
}
function saveRequest(draft) {
  const { original, mode } = draft;
  const updating = mode === "edit" || mode === "repair";
  const request = { id: updating ? original.id : draft.fields.name ?? "", version: updating ? original.version : null };
  if (mode === "repair") return { ...request, source: draft.source };
  const patch = {};
  for (const key of PRESET_KEYS) {
    if (updating && key === "name") continue;
    const value = draft.fields[key] ?? "";
    const before = updating ? original.fields[key] ?? "" : "";
    if (value !== before) patch[key] = value === "" ? null : value;
  }
  if (Object.keys(patch).length) request.patch = patch;
  if (updating ? draft.body !== original.body : draft.body !== "") request.body = draft.body;
  return request;
}
function isDirty(draft) {
  if (!draft) return false;
  if (draft.mode === "repair") return draft.source !== draft.original.source;
  const request = saveRequest(draft);
  return Boolean(request.patch || (draft.mode === "edit" ? request.body !== void 0 : draft.body !== ""));
}
var caught = (error) => ({ error: error instanceof Error ? error.message : String(error), code: "transport" });
var PresetsController = class {
  snapshot = { status: "idle", busy: false, catalogStatus: "idle", switches: {} };
  listeners = /* @__PURE__ */ new Set();
  disposed = false;
  loading;
  catalogLoading;
  client;
  /** Authoritative + optimistic state, keyed by agent. */
  switchRecords = /* @__PURE__ */ new Map();
  /** One tail promise per agent: same-agent writes serialize, other agents run in parallel. */
  switchQueues = /* @__PURE__ */ new Map();
  constructor(client) {
    this.client = client;
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  dispose() {
    this.disposed = true;
    this.listeners.clear();
  }
  publish(patch) {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
  /** Opening refreshes the roster without replacing an in-progress draft or its revision. */
  open() {
    void this.load();
    void this.loadModels();
  }
  load() {
    if (this.loading) return this.loading;
    this.publish({ status: "loading" });
    this.loading = this.fetchList().finally(() => {
      this.loading = void 0;
    });
    return this.loading;
  }
  async fetchList() {
    try {
      const reply = await this.client.call("list", null);
      if (reply.ok) this.publish({
        status: "ready",
        list: reply.value,
        listError: void 0,
        language: reply.value.language,
        switches: this.reconcileSwitches(reply.value)
      });
      else this.publish({ status: "error", listError: reply });
    } catch (error) {
      this.publish({ status: "error", listError: caught(error) });
    }
  }
  /**
   * A list arriving while a switch-set is in flight refreshes confirmed values
   * but keeps every queued patch applied on top (agy-H-11.2-4). Never a whole
   * table replacement: an agent with an in-flight write keeps its optimistic value.
   */
  reconcileSwitches(list) {
    const rows = [
      ...list.entries.map((row) => ({ key: row.id, row })),
      ...(Array.isArray(list.builtinMembers) ? list.builtinMembers : []).map((row) => ({ key: `builtin:${row.id}`, row }))
    ];
    for (const { key, row } of rows) {
      if (typeof row.id !== "string") continue;
      const record = this.switchRecords.get(key) ?? emptySwitchRecord();
      if (row.switches !== void 0 && typeof row.switches === "object") {
        record.confirmed = {
          ...typeof row.enabled === "boolean" ? { enable: row.enabled } : {},
          ...row.switches
        };
      }
      if (row.effective !== void 0) record.effective = { ...row.effective };
      if (record.pending.length === 0) record.updatedElsewhere = false;
      this.switchRecords.set(key, record);
    }
    const views = {};
    for (const [agent, record] of this.switchRecords) views[agent] = switchView(record);
    return views;
  }
  /** Current switch state for one agent; callers should prefer `getSnapshot().switches[agent]`. */
  switchView(agent) {
    const record = this.switchRecords.get(agent);
    return switchView(record ?? emptySwitchRecord());
  }
  /**
   * Write one switch patch. `agent` is the panel's map key: a bare agent name
   * addresses the file identity, a `builtin:`-prefixed key addresses the
   * built-in member (translated on the wire in {@link performSwitch}). The
   * optimistic value lands synchronously; the acknowledged value replaces it
   * on success, and a failure drops only that patch so any later queued
   * optimistic values survive.
   */
  switchSet(agent, patch) {
    if (this.disposed) return Promise.resolve();
    const record = this.switchRecords.get(agent) ?? emptySwitchRecord();
    const queued = { ...patch };
    record.pending.push(queued);
    record.failure = void 0;
    this.switchRecords.set(agent, record);
    this.publishSwitches();
    const previous = this.switchQueues.get(agent) ?? Promise.resolve();
    const running = previous.then(() => this.performSwitch(agent, queued));
    const tail = running.then(() => {
    }, () => {
    });
    this.switchQueues.set(agent, tail);
    void tail.then(() => {
      if (this.switchQueues.get(agent) === tail) this.switchQueues.delete(agent);
    });
    return running;
  }
  async performSwitch(key, patch) {
    const record = this.switchRecords.get(key) ?? emptySwitchRecord();
    try {
      const builtin = key.startsWith("builtin:");
      const payload = builtin ? { agent: key.slice("builtin:".length), kind: "builtin", patch } : { agent: key, patch };
      const reply = await this.client.call("switch-set", payload);
      if (!reply.ok) {
        record.failure = reply;
      } else {
        record.confirmed = { ...record.confirmed, ...reply.value.applied };
        record.effective = { ...reply.value.effective };
        record.serverRevision = reply.value.serverRevision;
        record.updatedElsewhere = reply.value.updatedElsewhere === true;
        record.failure = void 0;
      }
    } catch (error) {
      record.failure = caught(error);
    } finally {
      const index = record.pending.findIndex((item) => item === patch);
      if (index >= 0) record.pending.splice(index, 1);
      this.publishSwitches();
    }
  }
  publishSwitches() {
    const views = {};
    for (const [agent, record] of this.switchRecords) views[agent] = switchView(record);
    this.publish({ switches: views });
  }
  loadModels() {
    if (this.catalogLoading) return this.catalogLoading;
    this.publish({ catalogStatus: "loading", catalogError: void 0 });
    this.catalogLoading = this.client.models().then(
      (catalog) => this.publish({ catalogStatus: "ready", catalog, catalogError: void 0 }),
      (error) => this.publish({ catalogStatus: "error", catalogError: caught(error).error })
    ).finally(() => {
      this.catalogLoading = void 0;
    });
    return this.catalogLoading;
  }
  start(mode, original) {
    if (this.snapshot.busy || this.snapshot.draft) return;
    if (original && (!original.structured || original.error) && mode !== "repair") mode = "repair";
    const fields = mode === "create" ? {} : { ...original.fields };
    if (mode === "copy") delete fields.name;
    if (mode === "edit" || mode === "repair") fields.name = original.id;
    this.publish({ draft: { mode, original, fields, body: original?.body ?? "", source: original?.source ?? "", advanced: false }, failure: void 0, notice: void 0 });
  }
  field(key, value) {
    const draft = this.snapshot.draft;
    if (!draft || this.snapshot.busy || this.snapshot.confirmation || (draft.mode === "edit" || draft.mode === "repair") && key === "name") return;
    this.publish({ draft: { ...draft, fields: { ...draft.fields, [key]: value } }, failure: void 0 });
  }
  text(key, value) {
    if (!this.snapshot.draft || this.snapshot.busy || this.snapshot.confirmation) return;
    this.publish({ draft: { ...this.snapshot.draft, [key]: value }, failure: void 0 });
  }
  advanced(open) {
    if (this.snapshot.draft) this.publish({ draft: { ...this.snapshot.draft, advanced: open } });
  }
  discard(action) {
    if (this.snapshot.busy || this.snapshot.confirmation) return;
    if (isDirty(this.snapshot.draft)) this.publish({ confirmation: { kind: "discard", action } });
    else this.finishDiscard(action);
  }
  finishDiscard(action) {
    if (action === "repair") {
      const original = this.snapshot.draft?.original;
      this.publish({ draft: void 0, confirmation: void 0, failure: void 0 });
      if (original) this.start("repair", original);
      return;
    }
    this.publish({ draft: void 0, confirmation: void 0, failure: void 0, notice: void 0 });
    if (action === "refresh") this.open();
  }
  askDelete(entry) {
    if (!this.snapshot.busy && !this.snapshot.confirmation) this.publish({ confirmation: { kind: "delete", entry }, failure: void 0 });
  }
  cancelConfirmation() {
    if (!this.snapshot.busy) this.publish({ confirmation: void 0 });
  }
  async confirm() {
    const confirmation = this.snapshot.confirmation;
    if (!confirmation || this.snapshot.busy) return;
    if (confirmation.kind === "discard") this.finishDiscard(confirmation.action);
    else if (confirmation.kind === "display") await this.persist({ ...confirmation.request, confirmDisplayName: true });
    else {
      this.publish({ busy: true, confirmation: void 0, failure: void 0 });
      try {
        const reply = await this.client.call("remove", { id: confirmation.entry.id, version: confirmation.entry.version });
        if (!reply.ok) this.publish({ failure: reply });
        else {
          this.publish({ notice: stringsFor(this.snapshot.language).deletedNotice(confirmation.entry.id) });
          await this.loading;
          await this.load();
        }
      } catch (error) {
        this.publish({ failure: caught(error) });
      } finally {
        this.publish({ busy: false });
      }
    }
  }
  async save() {
    const draft = this.snapshot.draft;
    if (!draft || this.snapshot.busy || this.snapshot.confirmation) return;
    const request = saveRequest(draft);
    const previous = draft.original?.fields.display_name ?? "";
    if (draft.mode === "edit" && (draft.fields.display_name ?? "") !== previous) this.publish({ confirmation: { kind: "display", request } });
    else await this.persist(request);
  }
  async persist(request) {
    this.publish({ busy: true, confirmation: void 0, failure: void 0 });
    try {
      const reply = await this.client.call("save", request);
      if (!reply.ok) {
        if (reply.code === "confirmation_required") this.publish({ confirmation: { kind: "display", request } });
        else this.publish({ failure: reply });
      } else {
        this.publish({ draft: void 0, notice: stringsFor(this.snapshot.language).savedNotice(reply.value.id) });
        await this.loading;
        await this.load();
      }
    } catch (error) {
      this.publish({ failure: caught(error) });
    } finally {
      this.publish({ busy: false });
    }
  }
};

// src/client/AgentSwitchStrip.tsx
var import_react = require("react");

// src/client/AgentSwitchStrip.module.css
var AgentSwitchStrip_default = {
  strip: "AgentSwitchStrip_strip",
  field: "AgentSwitchStrip_field",
  label: "AgentSwitchStrip_label",
  toggle: "AgentSwitchStrip_toggle",
  control: "AgentSwitchStrip_control",
  customToggle: "AgentSwitchStrip_customToggle",
  overridden: "AgentSwitchStrip_overridden",
  follow: "AgentSwitchStrip_follow",
  hint: "AgentSwitchStrip_hint",
  error: "AgentSwitchStrip_error",
  notice: "AgentSwitchStrip_notice",
  scope: "AgentSwitchStrip_scope"
};

// src/client/AgentSwitchStrip.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var EMPTY_AGENT_SWITCH_VIEW = {
  values: {},
  pending: [],
  saving: false,
  updatedElsewhere: false
};
var FILE_THINKING_LEVELS = ["off", "low", "medium", "high", "xhigh", "max"];
function AgentSwitchStrip({
  row,
  view,
  catalog,
  catalogStatus,
  builtin,
  onChange,
  pending,
  language
}) {
  const t = stringsFor(language);
  const [customModel, setCustomModel] = (0, import_react.useState)(false);
  const [modelDraft, setModelDraft] = (0, import_react.useState)(void 0);
  const [roundsDraft, setRoundsDraft] = (0, import_react.useState)(void 0);
  const name = row.displayName ?? row.id;
  const count = pending ?? view.pending.length;
  const saving = view.saving || count > 0;
  const fixed = builtin?.fixed;
  const effectiveModel = view.effective?.model;
  let effectiveModelSupportsEfforts;
  if (builtin) {
    effectiveModelSupportsEfforts = builtin.thinkingOptions ? builtin.thinkingOptions.length > 0 : true;
  } else if (effectiveModel) {
    for (const group of catalog?.groups ?? []) {
      const match = group.models.find((model) => `${group.id}/${model.id}` === effectiveModel);
      if (match) {
        effectiveModelSupportsEfforts = (match.reasoning?.efforts?.length ?? 0) > 0;
        break;
      }
    }
  }
  const rules = switchDisableRules({
    brokenFile: row.broken,
    // A built-in row draws its model list from `builtin`; the dsh catalog is irrelevant.
    catalogStatus: builtin ? "ready" : catalogStatus ?? (catalog ? "ready" : "error"),
    effortsSupported: effectiveModelSupportsEfforts,
    effectiveDispatch: view.effective?.dispatch,
    saving,
    fixed
  });
  const unavailable = builtin?.availability?.ok === false;
  const disabled = (key) => rules.disabled[key] || unavailable && key !== "enable";
  const current = (key) => view.values[key] ?? null;
  const isSet = (key) => key !== "enable" && current(key) !== null;
  const stringValue = (key) => {
    const value = view.values[key];
    return value === void 0 || value === null ? "" : String(value);
  };
  const followText = (key) => {
    const effective = view.effective;
    if (!effective) return void 0;
    switch (key) {
      case "model":
        return effective.model ? t.switchFollows(effective.model) : void 0;
      case "thinking":
        return effective.thinking ? t.switchFollows(effective.thinking) : void 0;
      case "dispatch":
        return t.switchFollows(effective.dispatch === "background" ? t.switchBackground : t.switchForeground);
      case "resume":
        return t.switchFollows(effective.resume === "auto" ? t.switchResumeAuto : effective.resume === "opt-in" ? t.switchResumeOptIn : t.switchResumeOff);
      case "maxRounds":
        return t.switchFollows(effective.maxRounds ? String(effective.maxRounds) : t.switchNoCap);
      default:
        return void 0;
    }
  };
  const hints = [];
  if (saving) hints.push(t.switchSaving);
  if (rules.reasons.includes("broken")) hints.push(t.switchBrokenHint);
  if (rules.thinkingFollowOnly) hints.push(t.switchEffortUnsupported(effectiveModel ?? ""));
  if (rules.reasons.includes("background")) hints.push(t.switchResumeBgHint);
  if (rules.reasons.includes("fixed")) hints.push(t.switchFixed);
  if (builtin?.availability?.reason) hints.push(builtin.availability.reason);
  const field = (key, label, control) => {
    const overridden = isSet(key);
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
      "div",
      {
        className: AgentSwitchStrip_default.field,
        "data-switch-field": key,
        "data-overridden": overridden ? "true" : void 0,
        "data-set": overridden ? "true" : void 0,
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: AgentSwitchStrip_default.label, children: label }),
          control,
          overridden && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: AgentSwitchStrip_default.overridden, children: t.switchSet }),
          !overridden && followText(key) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: AgentSwitchStrip_default.follow, children: followText(key) })
        ]
      }
    );
  };
  const aria = (label) => `${name} \u00B7 ${label}`;
  const catalogModelValues = (catalog?.groups ?? []).flatMap((group) => group.models.map((model) => `${group.id}/${model.id}`));
  const builtinModelValues = (builtin?.modelOptions ?? []).map((option) => option.value);
  const modelValue = stringValue("model");
  const commitModel = () => {
    if (modelDraft === void 0) return;
    setModelDraft(void 0);
    if (modelDraft === modelValue) return;
    onChange({ model: modelDraft === "" ? null : modelDraft });
  };
  const modelSelect = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "select",
    {
      "data-switch-key": "model",
      "aria-label": aria(t.switchModel),
      "aria-busy": saving,
      disabled: disabled("model"),
      className: AgentSwitchStrip_default.control,
      value: modelValue,
      onChange: (event) => {
        const value = event.target.value;
        onChange({ model: value === "" ? null : value });
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: t.switchFollow }),
        builtin?.modelOptions?.length ? builtin.modelOptions.map((option) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: option.value, children: option.name ? `${option.name} (${option.value})` : option.value }, option.value)) : (catalog?.groups ?? []).map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("optgroup", { label: group.name, children: group.models.map((model) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", { value: `${group.id}/${model.id}`, children: [
          model.name,
          " (",
          group.id,
          "/",
          model.id,
          ")"
        ] }, `${group.id}/${model.id}`)) }, group.id)),
        modelValue !== "" && !builtinModelValues.includes(modelValue) && !catalogModelValues.includes(modelValue) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: modelValue, children: modelValue })
      ]
    }
  );
  const modelControl = builtin && customModel ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "input",
    {
      type: "text",
      "data-switch-key": "model",
      "aria-label": aria(t.switchModel),
      "aria-busy": saving,
      disabled: disabled("model"),
      className: AgentSwitchStrip_default.control,
      value: modelDraft ?? modelValue,
      onChange: (event) => setModelDraft(event.target.value),
      onBlur: commitModel,
      onKeyDown: (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commitModel();
        } else if (event.key === "Escape") {
          event.preventDefault();
          setModelDraft(void 0);
        }
      }
    }
  ) : modelSelect;
  const thinkingValues = rules.thinkingFollowOnly ? [] : builtin?.thinkingOptions ?? FILE_THINKING_LEVELS;
  const thinkingValue = stringValue("thinking");
  const dispatchValue = stringValue("dispatch");
  const resumeValue = stringValue("resume");
  const roundsValue = view.values.maxRounds ?? "";
  const commitRounds = () => {
    if (roundsDraft === void 0) return;
    setRoundsDraft(void 0);
    if (roundsDraft === String(roundsValue)) return;
    const parsed = Number(roundsDraft);
    onChange({ maxRounds: roundsDraft.trim() === "" || !Number.isInteger(parsed) || parsed < 1 ? null : parsed });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "div",
    {
      className: AgentSwitchStrip_default.strip,
      "data-switch-strip": "",
      "data-switch-row": row.id,
      "data-saving": saving ? "true" : void 0,
      "aria-busy": saving,
      children: [
        field("enable", t.switchEnable, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: AgentSwitchStrip_default.toggle, children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
            "input",
            {
              type: "checkbox",
              "data-switch-key": "enable",
              "aria-label": t.switchEnableAria(name, Boolean(view.values.enable)),
              "aria-busy": saving,
              disabled: disabled("enable"),
              checked: Boolean(view.values.enable),
              onChange: (event) => {
                onChange({ enable: event.target.checked });
              }
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: t.switchEnable })
        ] })),
        field("model", t.switchModel, modelControl),
        builtin && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: AgentSwitchStrip_default.customToggle, disabled: disabled("model"), onClick: () => {
          setModelDraft(void 0);
          setCustomModel(!customModel);
        }, children: customModel ? t.selectFromList : t.customInputButton }),
        field("thinking", t.switchThinking, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "select",
          {
            "data-switch-key": "thinking",
            "aria-label": aria(t.switchThinking),
            "aria-busy": saving,
            disabled: disabled("thinking"),
            className: AgentSwitchStrip_default.control,
            value: thinkingValue,
            onChange: (event) => {
              const value = event.target.value;
              onChange({ thinking: value === "" ? null : value });
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: t.switchFollow }),
              thinkingValues.map((value) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value, children: value }, value)),
              thinkingValue !== "" && !thinkingValues.includes(thinkingValue) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: thinkingValue, children: thinkingValue })
            ]
          }
        )),
        field("dispatch", t.switchDispatch, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "select",
          {
            "data-switch-key": "dispatch",
            "aria-label": aria(t.switchDispatch),
            "aria-busy": saving,
            disabled: disabled("dispatch"),
            className: AgentSwitchStrip_default.control,
            value: dispatchValue,
            onChange: (event) => {
              const value = event.target.value;
              onChange({ dispatch: value === "" ? null : value });
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: t.switchFollow }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "foreground", children: t.switchForeground }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "background", children: t.switchBackground })
            ]
          }
        )),
        field("resume", t.switchResume, /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
          "select",
          {
            "data-switch-key": "resume",
            "aria-label": aria(t.switchResume),
            "aria-busy": saving,
            disabled: disabled("resume"),
            className: AgentSwitchStrip_default.control,
            value: resumeValue,
            onChange: (event) => {
              const value = event.target.value;
              onChange({ resume: value === "" ? null : value });
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "", children: t.switchFollow }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "on", children: t.switchResumeOn }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "off", children: t.switchResumeOff })
            ]
          }
        )),
        field("maxRounds", t.switchRounds, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
          "input",
          {
            type: "number",
            min: 1,
            step: 1,
            "data-switch-key": "maxRounds",
            "aria-label": aria(t.switchRounds),
            "aria-busy": saving,
            disabled: disabled("maxRounds"),
            className: AgentSwitchStrip_default.control,
            value: roundsDraft ?? roundsValue,
            onChange: (event) => setRoundsDraft(event.target.value),
            onBlur: commitRounds,
            onKeyDown: (event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                commitRounds();
              } else if (event.key === "Escape") {
                event.preventDefault();
                setRoundsDraft(void 0);
              }
            }
          }
        )),
        hints.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: AgentSwitchStrip_default.hint, role: "status", children: hints.join(" \u00B7 ") }),
        view.failure && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: AgentSwitchStrip_default.error, role: "alert", children: t.switchSaveFailed(name, view.failure.error) }),
        view.updatedElsewhere && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: AgentSwitchStrip_default.notice, role: "status", children: t.switchUpdatedElsewhere }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: AgentSwitchStrip_default.scope, children: t.switchEffectiveHint })
      ]
    }
  );
}

// src/client/PresetsPage.module.css
var PresetsPage_default = {
  page: "PresetsPage_page",
  content: "PresetsPage_content",
  header: "PresetsPage_header",
  headingGroup: "PresetsPage_headingGroup",
  title: "PresetsPage_title",
  actions: "PresetsPage_actions",
  rowActions: "PresetsPage_rowActions",
  action: "PresetsPage_action",
  directory: "PresetsPage_directory",
  directoryHeader: "PresetsPage_directoryHeader",
  directoryIcon: "PresetsPage_directoryIcon",
  directoryPath: "PresetsPage_directoryPath",
  hint: "PresetsPage_hint",
  status: "PresetsPage_status",
  list: "PresetsPage_list",
  card: "PresetsPage_card",
  row: "PresetsPage_row",
  cardHeader: "PresetsPage_cardHeader",
  cardIdentity: "PresetsPage_cardIdentity",
  avatar: "PresetsPage_avatar",
  avatarError: "PresetsPage_avatarError",
  avatarIcon: "PresetsPage_avatarIcon",
  titleArea: "PresetsPage_titleArea",
  titleRow: "PresetsPage_titleRow",
  rowHeading: "PresetsPage_rowHeading",
  cardTitle: "PresetsPage_cardTitle",
  rowTitle: "PresetsPage_rowTitle",
  filePill: "PresetsPage_filePill",
  identifier: "PresetsPage_identifier",
  statusBadge: "PresetsPage_statusBadge",
  badge: "PresetsPage_badge",
  statusDot: "PresetsPage_statusDot",
  cardActions: "PresetsPage_cardActions",
  danger: "PresetsPage_danger",
  cardBody: "PresetsPage_cardBody",
  rowContent: "PresetsPage_rowContent",
  description: "PresetsPage_description",
  cardErrorBox: "PresetsPage_cardErrorBox",
  cardErrorHeader: "PresetsPage_cardErrorHeader",
  cardErrorText: "PresetsPage_cardErrorText",
  unstructuredNotice: "PresetsPage_unstructuredNotice",
  cardMeta: "PresetsPage_cardMeta",
  metaChip: "PresetsPage_metaChip",
  chipIcon: "PresetsPage_chipIcon",
  chipLabel: "PresetsPage_chipLabel",
  chipValue: "PresetsPage_chipValue",
  errorSummary: "PresetsPage_errorSummary",
  diagnostic: "PresetsPage_diagnostic",
  catalogError: "PresetsPage_catalogError",
  switchOverride: "PresetsPage_switchOverride",
  errorLink: "PresetsPage_errorLink",
  errorTitle: "PresetsPage_errorTitle",
  errorText: "PresetsPage_errorText",
  fieldError: "PresetsPage_fieldError",
  notice: "PresetsPage_notice",
  switchOverrideTitle: "PresetsPage_switchOverrideTitle",
  switchOverrideFields: "PresetsPage_switchOverrideFields",
  empty: "PresetsPage_empty",
  emptyIcon: "PresetsPage_emptyIcon",
  emptyTitle: "PresetsPage_emptyTitle",
  form: "PresetsPage_form",
  field: "PresetsPage_field",
  fieldHeader: "PresetsPage_fieldHeader",
  toggleCustom: "PresetsPage_toggleCustom",
  label: "PresetsPage_label",
  input: "PresetsPage_input",
  control: "PresetsPage_control",
  advancedToggle: "PresetsPage_advancedToggle",
  body: "PresetsPage_body",
  source: "PresetsPage_source",
  advanced: "PresetsPage_advanced",
  advancedFields: "PresetsPage_advancedFields",
  formFooter: "PresetsPage_formFooter",
  confirmText: "PresetsPage_confirmText"
};

// src/client/PresetsPage.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function WarningIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { x1: "12", y1: "9", x2: "12", y2: "13" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { x1: "12", y1: "17", x2: "12.01", y2: "17" })
  ] });
}
function FolderIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("svg", { className, width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" }) });
}
function ModelIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "4", y: "4", width: "16", height: "16", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "9", y: "9", width: "6", height: "6" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" })
  ] });
}
function ThinkingIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9 18h6" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M10 22h4" })
  ] });
}
function BackgroundIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "12", cy: "12", r: "10" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("polyline", { points: "12 6 12 12 16 14" })
  ] });
}
function DeepIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "6", cy: "6", r: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "6", cy: "18", r: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "18", cy: "9", r: "3" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M6 9v6" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M9 9h3a3 3 0 0 1 3 3v-3" })
  ] });
}
function RoundsIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "m17 2 4 4-4 4" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M3 11v-1a4 4 0 0 1 4-4h14" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "m7 22-4-4 4-4" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M21 13v1a4 4 0 0 1-4 4H3" })
  ] });
}
function EmptyIcon({ className }) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("svg", { className, width: "40", height: "40", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("rect", { x: "3", y: "11", width: "18", height: "10", rx: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("circle", { cx: "12", cy: "5", r: "2" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("path", { d: "M12 7v4" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { x1: "8", y1: "16", x2: "8.01", y2: "16" }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("line", { x1: "16", y1: "16", x2: "16.01", y2: "16" })
  ] });
}
function AgentAvatar({ name, isError }) {
  if (isError) {
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: `${PresetsPage_default.avatar} ${PresetsPage_default.avatarError}`, "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(WarningIcon, { className: PresetsPage_default.avatarIcon }) });
  }
  const initial = name.trim().slice(0, 1).toUpperCase();
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: PresetsPage_default.avatar, "aria-hidden": "true", children: initial || "?" });
}
function PresetsPage({ controller }) {
  const state = (0, import_react2.useSyncExternalStore)(controller.subscribe, controller.getSnapshot);
  const t = stringsFor(state.language);
  const { draft, confirmation, busy } = state;
  const issue = state.failure ?? state.listError;
  const failure = issue?.field === "id" ? { ...issue, field: "name" } : issue;
  const prefix = (0, import_react2.useId)();
  const heading = (0, import_react2.useRef)(null);
  const errorSummary = (0, import_react2.useRef)(null);
  const [customModelMode, setCustomModelMode] = (0, import_react2.useState)(false);
  const view = draft ? `${draft.mode}:${draft.original?.id ?? ""}` : "list";
  (0, import_react2.useEffect)(() => {
    controller.open();
  }, [controller]);
  (0, import_react2.useEffect)(() => {
    heading.current?.focus();
  }, [view]);
  (0, import_react2.useEffect)(() => {
    setCustomModelMode(false);
  }, [view]);
  (0, import_react2.useEffect)(() => {
    if (failure) {
      if (["deep", "background", "maxRounds"].includes(failure.field ?? "")) controller.advanced(true);
      errorSummary.current?.focus();
    }
  }, [controller, failure]);
  const fieldId = (key) => `${prefix}-${key}`;
  const fieldError = (key) => failure?.field === key ? failure.error : void 0;
  const common = (key) => ({ id: fieldId(key), disabled: busy, "aria-invalid": Boolean(fieldError(key)), "aria-describedby": `${fieldId(key)}-hint${fieldError(key) ? ` ${fieldId(key)}-error` : ""}` });
  const field = (key, hint, control, extraHeader) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.field, "data-state": fieldError(key) ? "error" : busy ? "disabled" : void 0, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.fieldHeader, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("label", { className: PresetsPage_default.label, htmlFor: fieldId(key), children: t.labels[key] }),
      extraHeader
    ] }),
    control,
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, id: `${fieldId(key)}-hint`, children: hint }),
    fieldError(key) && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.fieldError, id: `${fieldId(key)}-error`, children: fieldError(key) })
  ] });
  const input = (key, hint, extra = {}) => field(
    key,
    hint,
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Input, { ...common(key), ...extra, className: PresetsPage_default.input, value: draft?.fields[key] ?? "", onChange: (event) => controller.field(key, event.target.value) })
  );
  const select = (key, hint, options, disabled = false) => field(
    key,
    hint,
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("select", { ...common(key), disabled: disabled || busy, className: PresetsPage_default.control, value: draft?.fields[key] ?? "", onChange: (event) => controller.field(key, event.target.value), children: options.map(([value, label]) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value, children: label }, value)) })
  );
  const editable = draft?.mode === "create" || draft?.mode === "copy";
  const raw = draft?.mode === "repair";
  const summaryField = failure?.field && failure.field in t.labels ? raw && failure.field !== "source" ? "source" : failure.field : void 0;
  const catalogGroups = state.catalog?.groups ?? [];
  const builtinRows = state.list?.builtinMembers ?? [];
  const switchOverrideParts = (values) => {
    const parts = [];
    if (values?.model) parts.push(`${t.switchModel} ${values.model}`);
    if (values?.thinking) parts.push(`${t.switchThinking} ${values.thinking}`);
    if (values?.dispatch) parts.push(`${t.switchDispatch} ${values.dispatch === "background" ? t.switchBackground : t.switchForeground}`);
    if (values?.maxRounds) parts.push(`${t.switchRounds} ${values.maxRounds}`);
    return parts;
  };
  const overrideParts = draft?.mode === "edit" && draft.original ? switchOverrideParts(state.switches[draft.original.id]?.values) : [];
  const copyOverrideParts = draft?.mode === "copy" && draft.original ? switchOverrideParts(state.switches[draft.original.id]?.values) : [];
  const profileSource = draft?.mode === "edit" || draft?.mode === "copy" ? draft.original : void 0;
  const profileEntry = profileSource ? state.list?.entries.find((entry) => entry.id === profileSource.id) : void 0;
  const profileFields = [];
  if (profileEntry?.modelProfile) {
    const { model, thinking } = profileEntry.modelProfile;
    if (model && model !== (profileEntry.fields.model ?? "")) profileFields.push(`model ${model}`);
    if (thinking && thinking !== (profileEntry.fields.thinking ?? "")) profileFields.push(`thinking ${thinking}`);
  }
  const defaultModelSelection = state.catalog?.default;
  const defaultModelLabel = defaultModelSelection ? t.inheritDefaultRoute(`${defaultModelSelection.provider}/${defaultModelSelection.model}`) : t.inheritDefault;
  const currentModel = draft?.fields[key_of("model")] ?? "";
  function key_of(k) {
    return k;
  }
  const isModelInCatalog = currentModel === "" || catalogGroups.some((g) => g.models.some((m) => `${g.id}/${m.id}` === currentModel));
  const onModelChange = (nextModel) => {
    controller.field("model", nextModel);
    const effectiveRoute = nextModel || (defaultModelSelection ? `${defaultModelSelection.provider}/${defaultModelSelection.model}` : "");
    let targetModelObj;
    for (const group of catalogGroups) {
      for (const m of group.models) {
        if (`${group.id}/${m.id}` === effectiveRoute) {
          targetModelObj = m;
          break;
        }
      }
      if (targetModelObj) break;
    }
    if (targetModelObj) {
      const efforts = targetModelObj.reasoning?.efforts ?? [];
      if (efforts.length === 0) {
        if (draft?.fields.thinking) controller.field("thinking", "");
      } else if (draft?.fields.thinking && !efforts.some((e) => e.id === draft.fields.thinking)) {
        controller.field("thinking", "");
      }
    }
  };
  const effectiveModelRoute = currentModel || (defaultModelSelection ? `${defaultModelSelection.provider}/${defaultModelSelection.model}` : "");
  let effectiveModelObj;
  for (const group of catalogGroups) {
    for (const m of group.models) {
      if (`${group.id}/${m.id}` === effectiveModelRoute) {
        effectiveModelObj = m;
        break;
      }
    }
    if (effectiveModelObj) break;
  }
  let thinkingOptions = [];
  let thinkingHint = t.thinkingHint;
  let thinkingDisabled = false;
  if (effectiveModelObj) {
    const reasoning = effectiveModelObj.reasoning;
    if (reasoning?.efforts && reasoning.efforts.length > 0) {
      const defaultEffortNote = reasoning.defaultEffort ? ` (${reasoning.defaultEffort})` : "";
      thinkingOptions = [
        ["", t.inheritDefaultWithNote(defaultEffortNote)],
        ...reasoning.efforts.map((e) => [
          e.id,
          e.name && e.name.toLowerCase() !== e.id.toLowerCase() ? `${e.name} (${e.id})` : e.id
        ])
      ];
      if (draft?.fields.thinking && !thinkingOptions.some(([val]) => val === draft.fields.thinking)) {
        thinkingOptions.push([draft.fields.thinking, t.thinkingUnlisted(draft.fields.thinking)]);
      }
      thinkingHint = t.thinkingHintEfforts(reasoning.efforts.map((e) => e.id).join(" / "));
    } else {
      thinkingOptions = [["", t.thinkingUnsupportedOption]];
      if (draft?.fields.thinking) {
        thinkingOptions.push([draft.fields.thinking, t.thinkingUnsupportedValue(draft.fields.thinking)]);
      }
      thinkingHint = t.thinkingUnsupportedHint(effectiveModelObj.name);
      thinkingDisabled = true;
    }
  } else {
    const fallbackLevels = ["off", "low", "medium", "high", "xhigh", "max"];
    thinkingOptions = [
      ["", t.thinkingInheritDeployment],
      ...fallbackLevels.map((l) => [l, l])
    ];
    if (draft?.fields.thinking && !thinkingOptions.some(([val]) => val === draft.fields.thinking)) {
      thinkingOptions.push([draft.fields.thinking, draft.fields.thinking]);
    }
    if (state.catalogStatus === "loading") {
      thinkingHint = t.thinkingLoading;
    } else if (currentModel !== "") {
      thinkingHint = t.thinkingFallbackHint;
    }
  }
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("section", { className: PresetsPage_default.page, "data-view": draft?.mode ?? "list", "aria-busy": busy || state.status === "loading", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.content, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("header", { className: PresetsPage_default.header, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.headingGroup, children: [
          draft && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, variant: "ghost", disabled: busy, onClick: () => controller.discard("list"), children: t.backToList }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h1", { ref: heading, tabIndex: -1, className: PresetsPage_default.title, children: draft ? t.titles[draft.mode] : t.agentsTitle }),
          draft?.mode === "copy" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.copiedFrom(draft.original?.id ?? "") }),
          copyOverrideParts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.switchOverride, role: "note", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.switchOverrideTitle, children: t.copyOverrideNoteTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.switchOverrideFields, "data-override-fields": copyOverrideParts.join(" \u00B7 "), children: copyOverrideParts.join(" \u00B7 ") }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.copyOverrideNoteHint })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.actions, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, variant: "outline", disabled: busy || state.status === "loading", onClick: () => controller.discard("refresh"), children: state.status === "loading" ? t.refreshing : t.refresh }),
          !draft && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, variant: "primary", disabled: busy || state.status !== "ready", onClick: () => controller.start("create"), children: t.createAgent })
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.directory, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.directoryHeader, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FolderIcon, { className: PresetsPage_default.directoryIcon }),
          state.list && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.directoryPath, children: t.directory(state.list.directory) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.directoryHint })
      ] }),
      failure && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { ref: errorSummary, tabIndex: -1, role: "alert", className: PresetsPage_default.errorSummary, children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.errorTitle, children: state.failure ? t.errorActionIncomplete : t.errorReadFailed }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.errorText, children: failure.error }),
        draft && summaryField && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("a", { className: PresetsPage_default.errorLink, href: `#${fieldId(summaryField)}`, onClick: (event) => {
          event.preventDefault();
          document.getElementById(fieldId(summaryField))?.focus();
        }, children: t.checkField(t.labels[summaryField]) }),
        draft && failure.code === "source_required" && draft.mode === "edit" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, onClick: () => controller.discard("repair"), children: t.goToRepair })
      ] }),
      state.notice && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.notice, role: "status", children: state.notice }),
      !draft ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
        state.status === "loading" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.status, role: "status", children: t.loadingPresets }),
        state.status === "error" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.refreshFailed(Boolean(state.list)) }),
        state.status === "ready" && state.list?.entries.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.empty, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(EmptyIcon, { className: PresetsPage_default.emptyIcon }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { className: PresetsPage_default.emptyTitle, children: t.emptyTitle }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.emptyHint }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, variant: "primary", onClick: () => controller.start("create"), children: t.createAgent })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.list, children: [
          state.list?.entries.map((entry) => {
            const displayName = entry.fields.display_name || entry.id;
            const effective = state.switches[entry.id]?.effective;
            const effectiveModel = effective?.model ?? entry.fields.model;
            const effectiveThinking = effective?.thinking ?? entry.fields.thinking;
            const effectiveDispatch = effective?.dispatch ?? (entry.fields.background === "true" ? "background" : "foreground");
            const effectiveMaxRounds = effective?.maxRounds !== void 0 ? String(effective.maxRounds) : entry.fields.maxRounds;
            const isThinkingActive = Boolean(effectiveThinking && effectiveThinking !== "off");
            const thinkingValue = effectiveThinking || t.inheritDefault;
            const modelValue = effectiveModel || t.inheritDefault;
            return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "article",
              {
                className: `${PresetsPage_default.card} ${PresetsPage_default.row}`,
                "data-state": entry.error ? "error" : "ready",
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.cardHeader, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.cardIdentity, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(AgentAvatar, { name: displayName, isError: Boolean(entry.error) }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: PresetsPage_default.titleArea, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `${PresetsPage_default.rowHeading} ${PresetsPage_default.titleRow}`, children: [
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { className: `${PresetsPage_default.rowTitle} ${PresetsPage_default.cardTitle}`, children: displayName }),
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `${PresetsPage_default.identifier} ${PresetsPage_default.filePill}`, children: `${entry.id}.md` }),
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                          "span",
                          {
                            className: `${PresetsPage_default.badge} ${PresetsPage_default.statusBadge}`,
                            "data-status": entry.error ? "error" : entry.structured ? "ready" : "unstructured",
                            children: [
                              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.statusDot, "aria-hidden": "true" }),
                              entry.error ? t.statusBadgeError : entry.structured ? t.statusBadgeReady : t.statusBadgeRaw
                            ]
                          }
                        )
                      ] }) })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `${PresetsPage_default.rowActions} ${PresetsPage_default.cardActions}`, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                        import_dsh_client_ui_primitives.Button,
                        {
                          type: "button",
                          className: PresetsPage_default.action,
                          variant: "outline",
                          "aria-label": t.editAria(entry.id, Boolean(entry.error)),
                          disabled: busy || state.status !== "ready",
                          onClick: () => controller.start(entry.error || !entry.structured ? "repair" : "edit", entry),
                          children: entry.error ? t.titles.repair : entry.structured ? t.editAction : t.statusBadgeRaw
                        }
                      ),
                      !entry.error && entry.structured && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                        import_dsh_client_ui_primitives.Button,
                        {
                          type: "button",
                          className: PresetsPage_default.action,
                          variant: "outline",
                          "aria-label": t.copyAria(entry.id),
                          disabled: busy || state.status !== "ready",
                          onClick: () => controller.start("copy", entry),
                          children: t.copyAction
                        }
                      ),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                        import_dsh_client_ui_primitives.Button,
                        {
                          type: "button",
                          className: `${PresetsPage_default.action} ${PresetsPage_default.danger}`,
                          "aria-label": t.deleteAria(entry.id),
                          disabled: busy || state.status !== "ready",
                          onClick: () => controller.askDelete(entry),
                          children: t.deleteAction
                        }
                      )
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: `${PresetsPage_default.rowContent} ${PresetsPage_default.cardBody}`, children: entry.error ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.cardErrorBox, role: "alert", children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.cardErrorHeader, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(WarningIcon, {}),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: t.parseError })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: `${PresetsPage_default.errorText} ${PresetsPage_default.cardErrorText}`, children: entry.error })
                  ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.description, "data-empty": !entry.fields.description, children: entry.fields.description || t.descriptionEmpty }),
                    !entry.structured && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.unstructuredNotice, children: t.unstructuredNotice })
                  ] }) }),
                  !entry.error && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.cardMeta, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: PresetsPage_default.metaChip, "data-kind": "model", title: t.modelRouteTitle(modelValue), children: [
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ModelIcon, { className: PresetsPage_default.chipIcon }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipLabel, children: t.modelChipLabel }),
                      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipValue, children: modelValue })
                    ] }),
                    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                      "span",
                      {
                        className: PresetsPage_default.metaChip,
                        "data-kind": "thinking",
                        "data-active": isThinkingActive ? "true" : "false",
                        "data-level": effectiveThinking || "default",
                        title: t.thinkingChipTitle(thinkingValue),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ThinkingIcon, { className: PresetsPage_default.chipIcon }),
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipLabel, children: t.thinkingChipLabel }),
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipValue, children: thinkingValue })
                        ]
                      }
                    ),
                    (effectiveDispatch === "background" || entry.fields.background) && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                      "span",
                      {
                        className: PresetsPage_default.metaChip,
                        "data-kind": "background",
                        title: effectiveDispatch === "background" ? t.backgroundContinuousTitle : t.backgroundOnceTitle,
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(BackgroundIcon, { className: PresetsPage_default.chipIcon }),
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipValue, children: effectiveDispatch === "background" ? t.backgroundContinuous : t.backgroundForeground })
                        ]
                      }
                    ),
                    entry.fields.deep !== void 0 && entry.fields.deep !== "" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                      "span",
                      {
                        className: PresetsPage_default.metaChip,
                        "data-kind": "deep",
                        title: entry.fields.deep === "0" ? t.deepLeafTitle : t.deepDispatchTitle(entry.fields.deep),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(DeepIcon, { className: PresetsPage_default.chipIcon }),
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipValue, children: entry.fields.deep === "0" ? t.deepLeaf : t.deepValue(entry.fields.deep) })
                        ]
                      }
                    ),
                    effectiveMaxRounds && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                      "span",
                      {
                        className: PresetsPage_default.metaChip,
                        "data-kind": "rounds",
                        title: t.roundsTitle(effectiveMaxRounds),
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RoundsIcon, { className: PresetsPage_default.chipIcon }),
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: PresetsPage_default.chipValue, children: t.roundsValue(effectiveMaxRounds) })
                        ]
                      }
                    )
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                    AgentSwitchStrip,
                    {
                      row: { id: entry.id, broken: Boolean(entry.error), displayName },
                      view: state.switches[entry.id] ?? EMPTY_AGENT_SWITCH_VIEW,
                      catalog: state.catalog,
                      catalogStatus: state.catalogStatus,
                      onChange: (patch) => {
                        void controller.switchSet(entry.id, patch);
                      },
                      pending: state.switches[entry.id]?.pending.length,
                      language: state.language
                    }
                  )
                ]
              },
              entry.id
            );
          }),
          builtinRows.map((member) => {
            const displayName = member.displayName ?? member.id;
            return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("article", { className: `${PresetsPage_default.card} ${PresetsPage_default.row}`, "data-state": "ready", children: [
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: PresetsPage_default.cardHeader, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.cardIdentity, children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(AgentAvatar, { name: displayName }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: PresetsPage_default.titleArea, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `${PresetsPage_default.rowHeading} ${PresetsPage_default.titleRow}`, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("h2", { className: `${PresetsPage_default.rowTitle} ${PresetsPage_default.cardTitle}`, children: displayName }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `${PresetsPage_default.identifier} ${PresetsPage_default.filePill}`, children: "agy" })
                ] }) })
              ] }) }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                AgentSwitchStrip,
                {
                  row: { id: member.id, displayName },
                  view: state.switches[`builtin:${member.id}`] ?? EMPTY_AGENT_SWITCH_VIEW,
                  catalog: state.catalog,
                  catalogStatus: state.catalogStatus,
                  builtin: member,
                  onChange: (patch) => {
                    void controller.switchSet(`builtin:${member.id}`, patch);
                  },
                  pending: state.switches[`builtin:${member.id}`]?.pending.length,
                  language: state.language
                }
              )
            ] }, `builtin:${member.id}`);
          })
        ] })
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("form", { className: PresetsPage_default.form, onSubmit: (event) => {
        event.preventDefault();
        void controller.save();
      }, children: [
        input("name", editable ? t.nameHintEditable : t.nameHintFixed, { readOnly: !editable, required: true }),
        raw ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
          draft.original?.error && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.diagnostic, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.errorTitle, children: t.diagnosticTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.errorText, children: draft.original.error })
          ] }),
          field("source", t.sourceHint(draft.original.id), /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("textarea", { ...common("source"), className: `${PresetsPage_default.control} ${PresetsPage_default.source}`, value: draft.source, spellCheck: false, onChange: (event) => controller.text("source", event.target.value) }))
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
          overrideParts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.switchOverride, role: "note", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.switchOverrideTitle, children: t.switchOverrideTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.switchOverrideFields, "data-override-fields": overrideParts.join(" \u00B7 "), children: overrideParts.join(" \u00B7 ") }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.switchOverrideHint(t.switchFollow) })
          ] }),
          profileFields.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.switchOverride, role: "note", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.switchOverrideTitle, children: draft?.mode === "copy" ? t.copyProfileNoteTitle : t.modelProfileNoteTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.switchOverrideFields, "data-profile-fields": profileFields.join(" \u00B7 "), children: profileFields.join(" \u00B7 ") }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: draft?.mode === "copy" ? t.copyProfileNoteHint : t.modelProfileNoteHint })
          ] }),
          input("display_name", t.displayNameHint),
          input("description", t.descriptionHint),
          customModelMode ? field(
            "model",
            t.customModelHint,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Input, { ...common("model"), className: PresetsPage_default.input, placeholder: t.customModelPlaceholder, value: currentModel, onChange: (event) => onModelChange(event.target.value) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: PresetsPage_default.toggleCustom, onClick: () => setCustomModelMode(false), children: t.selectFromList })
          ) : field(
            "model",
            t.catalogModelHint,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "select",
              {
                ...common("model"),
                className: PresetsPage_default.control,
                value: currentModel,
                onChange: (event) => {
                  const val = event.target.value;
                  if (val === "__custom__") setCustomModelMode(true);
                  else onModelChange(val);
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "", children: defaultModelLabel }),
                  catalogGroups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("optgroup", { label: group.name, children: group.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("option", { value: `${group.id}/${m.id}`, children: [
                    m.name,
                    " (",
                    group.id,
                    "/",
                    m.id,
                    ")"
                  ] }, `${group.id}/${m.id}`)) }, group.id)),
                  !isModelInCatalog && currentModel !== "" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("optgroup", { label: t.notInCatalogGroup, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: currentModel, children: currentModel }) }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("option", { value: "__custom__", children: t.customInputOption })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("button", { type: "button", className: PresetsPage_default.toggleCustom, onClick: () => setCustomModelMode(true), children: t.customInputButton })
          ),
          state.catalogStatus === "loading" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, role: "status", children: t.loadingCatalog }),
          state.catalogError && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.catalogError, role: "status", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.errorText, children: t.catalogError(state.catalogError) }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, children: t.catalogErrorHint }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, disabled: busy || state.catalogStatus === "loading", onClick: () => {
              void controller.loadModels();
            }, children: t.retryCatalog })
          ] }),
          state.catalog?.failures.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.errorText, children: t.catalogFailure(item.name, item.message) }, item.id)),
          select("thinking", thinkingHint, thinkingOptions, thinkingDisabled),
          field("body", t.bodyHint, /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("textarea", { ...common("body"), className: `${PresetsPage_default.control} ${PresetsPage_default.body}`, value: draft.body, onChange: (event) => controller.text("body", event.target.value) })),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("details", { className: PresetsPage_default.advanced, open: draft.advanced, onToggle: (event) => controller.advanced(event.currentTarget.open), children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("summary", { className: PresetsPage_default.advancedToggle, children: t.advancedTitle }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.advancedFields, children: [
              input("deep", t.deepHint, { type: "number", min: 0, step: 1, placeholder: t.deepPlaceholder }),
              select("background", t.backgroundHint, [["", t.backgroundInheritOption], ["false", t.backgroundFalseOption], ["true", t.backgroundTrueOption]]),
              input("maxRounds", t.maxRoundsHint, { type: "number", min: 1, step: 1, placeholder: t.maxRoundsPlaceholder })
            ] })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("footer", { className: PresetsPage_default.formFooter, children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.hint, role: "status", children: busy ? t.saving : isDirty(draft) ? t.unsavedChanges : t.noChanges }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.actions, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, variant: "outline", disabled: busy, onClick: () => controller.discard("list"), children: t.cancel }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "submit", className: PresetsPage_default.action, variant: "primary", disabled: busy || !editable && !isDirty(draft), children: busy ? t.saving : t.savePreset })
          ] })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_dsh_client_ui_primitives.Modal, { open: Boolean(confirmation), onClose: () => controller.cancelConfirmation(), title: confirmation?.kind === "delete" ? t.deleteConfirmTitle(confirmation.entry.id) : confirmation?.kind === "display" ? t.displayNameConfirmTitle : t.discardConfirmTitle, closeLabel: t.closeLabel, footer: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: PresetsPage_default.actions, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, "data-modal-autofocus": true, disabled: busy, onClick: () => controller.cancelConfirmation(), children: t.cancel }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(import_dsh_client_ui_primitives.Button, { type: "button", className: PresetsPage_default.action, variant: "primary", disabled: busy, onClick: () => {
        void controller.confirm();
      }, children: confirmation?.kind === "delete" ? t.confirmDelete : confirmation?.kind === "display" ? t.confirmSave : t.discardChanges })
    ] }), children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.confirmText, children: confirmation?.kind === "delete" ? t.deleteConfirmText(confirmation.entry.id) : confirmation?.kind === "display" ? t.displayNameConfirmText : confirmation?.kind === "discard" && confirmation.action === "refresh" ? t.discardRefreshText : confirmation?.kind === "discard" && confirmation.action === "repair" ? t.discardRepairText : t.discardListText }),
      confirmation?.kind === "delete" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.directoryPath, children: t.directory(state.list?.directory ?? "") }),
      confirmation?.kind === "display" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("p", { className: PresetsPage_default.directoryPath, children: t.confirmTarget(confirmation.request.id) })
    ] })
  ] });
}

// src/client/AgyPage.tsx
var import_react3 = require("react");
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/acp/result-header.ts
var AGY_THINKING_LEVELS = ["low", "medium", "high", "xhigh", "default"];
var ELAPSED_RE = /^\d+(?:\.\d+)?s$/;
var TOKENS_RE = /^(\d+) tokens$/;
var TOOL_CALLS_RE = /^(\d+) tool calls$/;
function isThinking(value) {
  return typeof value === "string" && AGY_THINKING_LEVELS.includes(value);
}
function parseAgyResultHeader(text) {
  if (typeof text !== "string") return null;
  const firstLine = text.split(/\r?\n/, 1)[0].trim();
  if (!firstLine.startsWith("[") || !firstLine.endsWith("]")) return null;
  const parts = firstLine.slice(1, -1).split(" \u00B7 ");
  if (parts[0] !== "agy" || parts.length < 3) return null;
  const parsed = { model: null, elapsedSeconds: null, thinking: null, tokens: null, toolCalls: null };
  let modelTaken = false;
  for (let index = 1; index < parts.length; index++) {
    const part = parts[index];
    if (ELAPSED_RE.test(part)) {
      if (parsed.elapsedSeconds !== null) return null;
      parsed.elapsedSeconds = Number.parseFloat(part.slice(0, -1));
    } else if (isThinking(part)) {
      if (parsed.thinking !== null) return null;
      parsed.thinking = part;
    } else if (TOKENS_RE.test(part)) {
      if (parsed.tokens !== null) return null;
      parsed.tokens = Number.parseInt(TOKENS_RE.exec(part)[1], 10);
    } else if (TOOL_CALLS_RE.test(part)) {
      if (parsed.toolCalls !== null) return null;
      parsed.toolCalls = Number.parseInt(TOOL_CALLS_RE.exec(part)[1], 10);
    } else if (!modelTaken && part !== "") {
      parsed.model = part;
      modelTaken = true;
    } else {
    }
  }
  if (parsed.model === null || parsed.elapsedSeconds === null) return null;
  return parsed;
}

// src/client/agy-status.ts
var AGY_STALE_GRACE_MS = 6e4;
var AGY_MAX_ROWS = 20;
function createSettlementCache() {
  const bySession = /* @__PURE__ */ new Map();
  return {
    see(sessionId, settlement) {
      if (typeof sessionId !== "string" || typeof settlement?.senderSessionId !== "string") return;
      let bySender = bySession.get(sessionId);
      if (bySender === void 0) {
        bySender = /* @__PURE__ */ new Map();
        bySession.set(sessionId, bySender);
      }
      bySender.set(settlement.senderSessionId, settlement);
    },
    list(sessionId) {
      const bySender = bySession.get(sessionId);
      return bySender === void 0 ? [] : [...bySender.values()];
    },
    clear(sessionId) {
      if (sessionId === void 0) bySession.clear();
      else bySession.delete(sessionId);
    }
  };
}
function outcomeOf(stopReason) {
  if (stopReason === "completed") return "completed";
  if (stopReason === "aborted") return "cancelled";
  return "failed";
}
function textOf(block) {
  if (block === null || typeof block !== "object") return void 0;
  const candidate = block;
  return candidate.type === "text" && typeof candidate.text === "string" ? candidate.text : void 0;
}
function bodyAfterSummary(content) {
  if (!Array.isArray(content)) return [];
  const body = [];
  for (let index = 1; index < content.length; index++) {
    const text = textOf(content[index]);
    if (text !== void 0) body.push(text);
  }
  return body;
}
function parseSettlement(eventData) {
  if (eventData === null || typeof eventData !== "object") return void 0;
  const source = eventData.source;
  if (source === null || typeof source !== "object") return void 0;
  const candidate = source;
  if (candidate.kind !== "subagent-settled" || typeof candidate.senderSessionId !== "string" || candidate.senderSessionId === "") return void 0;
  const content = eventData.content;
  const summary = Array.isArray(content) ? textOf(content[0]) : void 0;
  return {
    senderSessionId: candidate.senderSessionId,
    stopReason: typeof candidate.stopReason === "string" ? candidate.stopReason : void 0,
    ...summary === void 0 ? {} : { summary },
    body: bodyAfterSummary(content)
  };
}
function reduceAgyStatus(catalog, settlements, now, backgroundTimeoutMs = Number.POSITIVE_INFINITY, history) {
  const byId = /* @__PURE__ */ new Map();
  for (const row of catalog) {
    if (row.mode !== "external" || typeof row.id !== "string" || row.id === "") continue;
    if (typeof row.createdAt !== "number" || !Number.isFinite(row.createdAt)) continue;
    const previous = byId.get(row.id);
    if (previous === void 0 || row.createdAt >= previous.createdAt) byId.set(row.id, row);
  }
  const settledById = /* @__PURE__ */ new Map();
  for (const settlement of settlements) {
    if (typeof settlement?.senderSessionId !== "string") continue;
    settledById.set(settlement.senderSessionId, settlement);
  }
  const rows = [];
  for (const row of byId.values()) {
    const settlement = settledById.get(row.id);
    let outcome;
    if (settlement !== void 0) {
      outcome = outcomeOf(settlement.stopReason);
    } else if (history?.truncated === true && history.earliestTime !== null && row.createdAt < history.earliestTime) {
      outcome = "unknown";
    } else if (now > row.createdAt + backgroundTimeoutMs + AGY_STALE_GRACE_MS) {
      outcome = "unknown";
    } else {
      outcome = "running";
    }
    rows.push({
      id: row.id,
      label: row.label || row.name || row.id,
      name: row.name,
      createdAt: row.createdAt,
      outcome
    });
  }
  rows.sort((left, right) => right.createdAt - left.createdAt || left.id.localeCompare(right.id));
  return rows.slice(0, AGY_MAX_ROWS);
}

// src/client/AgyPage.module.css
var AgyPage_default = {
  page: "AgyPage_page",
  content: "AgyPage_content",
  header: "AgyPage_header",
  headingGroup: "AgyPage_headingGroup",
  title: "AgyPage_title",
  subtitle: "AgyPage_subtitle",
  action: "AgyPage_action",
  danger: "AgyPage_danger",
  hint: "AgyPage_hint",
  notice: "AgyPage_notice",
  error: "AgyPage_error",
  list: "AgyPage_list",
  card: "AgyPage_card",
  identity: "AgyPage_identity",
  avatar: "AgyPage_avatar",
  meta: "AgyPage_meta",
  rowHeading: "AgyPage_rowHeading",
  rowTitle: "AgyPage_rowTitle",
  identifier: "AgyPage_identifier",
  badge: "AgyPage_badge",
  dot: "AgyPage_dot",
  "agy-pulse": "AgyPage_agy-pulse",
  actions: "AgyPage_actions",
  empty: "AgyPage_empty",
  emptyTitle: "AgyPage_emptyTitle"
};

// src/client/AgyPage.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function createdAgo(createdAt, now, t) {
  const minutes = Math.max(0, Math.floor((now - createdAt) / 6e4));
  if (minutes < 1) return t.justNow;
  if (minutes < 60) return t.agoMinutes(minutes);
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t.agoHours(hours);
  return t.agoDays(Math.floor(hours / 24));
}
function duration(ms) {
  const seconds = Math.max(0, ms / 1e3);
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const wholeSeconds = Math.floor(seconds);
  const minutes = Math.floor(wholeSeconds / 60);
  if (minutes < 60) return `${minutes}m ${(seconds - minutes * 60).toFixed(1)}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
function resultHeader(controller, sessionId, rowId) {
  if (sessionId === void 0) return null;
  for (const text of controller.settlementBody(sessionId, rowId)) {
    const header = parseAgyResultHeader(text);
    if (header !== null) return header;
  }
  return null;
}
function unknownText(row, observedAt, timeoutMs, history, t) {
  if (history?.truncated === true && history.earliestTime !== null && row.createdAt < history.earliestTime) return t.unknownOutsideHistory;
  if (observedAt > row.createdAt + timeoutMs + AGY_STALE_GRACE_MS) return t.unknownClosed;
  return t.unknownOutsideHistory;
}
function Metrics({ row, header, now, t }) {
  const pending = row.outcome === "running" || row.outcome === "unknown";
  const value = (value2) => pending || value2 === null ? t.fallback : String(value2);
  const elapsed = row.outcome === "running" ? duration(now - row.createdAt) : header?.elapsedSeconds !== null && header?.elapsedSeconds !== void 0 ? duration(header.elapsedSeconds * 1e3) : t.fallback;
  const thinking = !pending && header?.thinking ? header.thinking === "default" ? t.defaultValue : header.thinking : t.fallback;
  const metrics = [
    [t.tokens, value(header?.tokens ?? null)],
    [t.toolCalls, value(header?.toolCalls ?? null)],
    [t.model, value(header?.model ?? null)],
    [t.thinking, thinking]
  ];
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("p", { className: AgyPage_default.hint, children: [
      t.elapsed,
      ": ",
      elapsed
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dl", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: "12px 20px", margin: "16px 0 0" }, children: metrics.map(([label, metric]) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dt", { style: { color: "var(--dsw-alias-label-secondary)", fontSize: 12 }, children: label }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("dd", { style: { margin: "3px 0 0", fontSize: 13, overflowWrap: "anywhere" }, title: pending ? t.shownAfterSettlement : void 0, children: metric })
    ] }, label)) })
  ] });
}
function AgyPage({ controller }) {
  const state = (0, import_react3.useSyncExternalStore)(controller.subscribe, controller.getSnapshot);
  const t = agyStringsFor(state.language);
  const id = (0, import_react3.useId)();
  (0, import_react3.useEffect)(() => {
    controller.open();
    return () => controller.close();
  }, [controller]);
  const now = state.observedAt;
  const loading = state.status === "loading";
  const sessionId = state.sessionId;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("section", { className: AgyPage_default.page, "aria-label": t.title, "aria-busy": loading, children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.content, children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: AgyPage_default.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.headingGroup, children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h1", { className: AgyPage_default.title, children: t.title }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: AgyPage_default.subtitle, children: t.description })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.Button, { type: "button", className: AgyPage_default.action, variant: "outline", "aria-label": t.refresh, disabled: loading, onClick: () => controller.refresh(), children: loading ? t.refreshing : t.refresh })
    ] }),
    state.notice && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: AgyPage_default.notice, role: "status", children: state.notice }),
    state.error && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: AgyPage_default.error, role: "alert", children: state.error }),
    state.rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.empty, role: "status", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h2", { className: AgyPage_default.emptyTitle, children: t.emptyTitle }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { className: AgyPage_default.hint, children: t.emptyHint })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: AgyPage_default.list, children: state.rows.map((row) => {
      const terminal = row.outcome === "completed" || row.outcome === "failed" || row.outcome === "cancelled";
      const expanded = terminal && sessionId !== void 0 && controller.isExpanded(sessionId, row.id);
      const header = terminal ? resultHeader(controller, sessionId, row.id) : null;
      const body = expanded && sessionId !== void 0 ? controller.settlementBody(sessionId, row.id) : [];
      const detailLabel = row.outcome === "completed" ? t.viewResult : t.viewDetails;
      const detailId = `${id}-${row.id}-details`;
      const titleId = `${id}-${row.id}-title`;
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        "article",
        {
          className: AgyPage_default.card,
          "data-status": row.outcome,
          "aria-labelledby": titleId,
          style: { alignItems: "flex-start", flexWrap: "wrap" },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { flex: "1 1 420px", minWidth: 0 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.identity, children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: AgyPage_default.avatar, "aria-hidden": "true", children: row.label.trim().slice(0, 1).toUpperCase() || "?" }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.meta, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.rowHeading, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("h2", { id: titleId, className: AgyPage_default.rowTitle, children: row.label }),
                    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: AgyPage_default.badge, "data-status": row.outcome, children: [
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: AgyPage_default.dot, "aria-hidden": "true" }),
                      t.outcome[row.outcome]
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: AgyPage_default.identifier, children: row.id }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: AgyPage_default.hint, children: createdAgo(row.createdAt, now, t) }),
                  row.outcome === "unknown" && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: AgyPage_default.hint, children: unknownText(row, now, state.backgroundTimeoutMs, state.historyWindow, t) })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(Metrics, { row, header, now, t }),
              expanded && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                "div",
                {
                  id: detailId,
                  role: "region",
                  "aria-label": `${detailLabel} ${row.label}`,
                  style: { maxHeight: "min(50vh, 480px)", overflow: "auto", marginTop: 16, padding: 12, border: "1px solid var(--dsw-alias-border-l1)", borderRadius: "var(--dsw-radius-md)", whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
                  children: body.length > 0 ? body.map((text, index) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { style: { margin: index === 0 ? 0 : "8px 0 0" }, children: text }, `${index}-${text.slice(0, 24)}`)) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("p", { style: { margin: 0 }, children: t.noSettlementDetails })
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: AgyPage_default.actions, role: "group", "aria-label": t.title, children: [
              terminal && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                import_dsh_client_ui_primitives2.Button,
                {
                  type: "button",
                  className: AgyPage_default.action,
                  variant: "outline",
                  "aria-expanded": expanded,
                  "aria-controls": detailId,
                  "aria-label": `${expanded ? t.collapse : detailLabel} ${row.label}`,
                  onClick: () => {
                    if (sessionId !== void 0) controller.toggleExpanded(sessionId, row.id);
                  },
                  children: expanded ? t.collapse : detailLabel
                }
              ),
              row.outcome === "running" && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                import_dsh_client_ui_primitives2.Button,
                {
                  type: "button",
                  className: `${AgyPage_default.action} ${AgyPage_default.danger}`,
                  variant: "outline",
                  "aria-label": t.stopAria(row.label),
                  disabled: Boolean(state.busy[row.id]),
                  onClick: () => {
                    void controller.stop(row.id);
                  },
                  children: state.busy[row.id] ? t.stopping : t.stop
                }
              )
            ] })
          ]
        },
        row.id
      );
    }) })
  ] }) });
}

// src/client/agy-state.ts
var DEFAULT_AGY_BACKGROUND_TIMEOUT_MS = 36e5;
var AGY_LIST_TIMEOUT_FIELD = "agyBackgroundTimeoutMs";
var POLL_MS = 3e3;
var expansionKey = (sessionId, rowId) => `${sessionId}\0${rowId}`;
function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
}
var AgyController = class {
  snapshot;
  listeners = /* @__PURE__ */ new Set();
  cache = createSettlementCache();
  expanded = /* @__PURE__ */ new Set();
  disposed = false;
  active = false;
  loading;
  loadingSessionId;
  lastCatalogKey;
  lastLoadedSessionId;
  historyWindows = /* @__PURE__ */ new Map();
  poll;
  unsubscribe;
  client;
  constructor(client, language = "zh") {
    this.client = client;
    this.snapshot = {
      status: "idle",
      rows: [],
      language,
      sessionId: void 0,
      historyWindow: void 0,
      observedAt: 0,
      busy: {},
      backgroundTimeoutMs: DEFAULT_AGY_BACKGROUND_TIMEOUT_MS,
      expanded: {}
    };
  }
  setLanguage = (language) => {
    if (this.snapshot.language !== language) this.publish({ language });
  };
  getSnapshot = () => this.snapshot;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  publish(patch) {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
  /** Expansion is per (sessionId, row.id): the same id in another session stays collapsed. */
  isExpanded = (sessionId, rowId) => this.expanded.has(expansionKey(sessionId, rowId));
  toggleExpanded = (sessionId, rowId) => {
    const key = expansionKey(sessionId, rowId);
    if (this.expanded.has(key)) this.expanded.delete(key);
    else this.expanded.add(key);
    const expanded = {};
    for (const item of this.expanded) expanded[item] = true;
    this.publish({ expanded });
  };
  /** Settlement body already loaded for a row; expanding never issues a second RPC. */
  settlementBody = (sessionId, rowId) => this.cache.list(sessionId).find((settlement) => settlement.senderSessionId === rowId)?.body ?? [];
  stillCurrent(sessionId) {
    return !this.disposed && sessionId !== void 0 && sessionId === this.client.currentSessionId();
  }
  backgroundTimeout() {
    const supplied = this.client.backgroundTimeoutMs?.();
    return typeof supplied === "number" && Number.isFinite(supplied) && supplied > 0 ? supplied : DEFAULT_AGY_BACKGROUND_TIMEOUT_MS;
  }
  /** P2-9: once every visible row is terminal and the catalog did not move, no re-page is needed. */
  canSkipPage(sessionId, catalogKey2) {
    if (sessionId === "" || this.snapshot.sessionId !== sessionId) return false;
    if (this.lastLoadedSessionId !== sessionId || this.lastCatalogKey === void 0 || this.lastCatalogKey !== catalogKey2) return false;
    return this.snapshot.status === "ready" && this.snapshot.rows.every((row) => row.outcome !== "running" && row.outcome !== "unknown");
  }
  /** Mount: one full refresh, then incremental + short polling fallback. */
  open() {
    if (this.disposed || this.active) return;
    this.active = true;
    this.unsubscribe = this.client.subscribe(() => {
      void this.load(false);
    });
    this.poll = setInterval(() => {
      void this.load(false);
    }, POLL_MS);
    void this.load(true);
  }
  /** Unmount: keep the controller (and any in-flight stop) but stop background reads. */
  close() {
    this.active = false;
    if (this.poll !== void 0) {
      clearInterval(this.poll);
      this.poll = void 0;
    }
    if (this.unsubscribe !== void 0) {
      this.unsubscribe();
      this.unsubscribe = void 0;
    }
  }
  dispose() {
    this.close();
    this.disposed = true;
    this.listeners.clear();
  }
  refresh() {
    void this.load(true);
  }
  load(withRefresh) {
    const sessionId = this.client.currentSessionId();
    if (this.loading !== void 0 && this.loadingSessionId === sessionId) return this.loading;
    const switched = this.snapshot.sessionId !== sessionId;
    if (sessionId === void 0 || switched) {
      this.lastLoadedSessionId = void 0;
      this.lastCatalogKey = void 0;
      if (this.snapshot.notice !== void 0 || this.snapshot.error !== void 0) {
        this.publish({ notice: void 0, error: void 0 });
      }
    }
    if (sessionId === void 0) {
      this.publish({ status: "ready", rows: [], sessionId: void 0, historyWindow: void 0, observedAt: Date.now(), error: void 0, notice: void 0 });
      return Promise.resolve();
    }
    if (withRefresh) this.publish({ status: "loading" });
    this.loadingSessionId = sessionId;
    const run = (async () => {
      try {
        if (withRefresh) await this.client.refresh(sessionId);
        if (!this.stillCurrent(sessionId)) return;
        const catalog = this.client.catalog(sessionId);
        const catalogKey2 = catalog.map((row) => `${row.id}:${row.createdAt}`).join("|");
        const skipPage = this.canSkipPage(sessionId, catalogKey2);
        const timeoutMs = this.backgroundTimeout();
        let error;
        let historyWindow = this.historyWindows.get(sessionId) ?? { truncated: false, earliestTime: null };
        if (!skipPage) {
          try {
            if (this.client.page !== void 0) {
              const page = await this.client.page(sessionId);
              if (!this.stillCurrent(sessionId)) return;
              for (const settlement of page.settlements) this.cache.see(sessionId, settlement);
              historyWindow = { truncated: page.hasMore === true, earliestTime: page.earliestTime };
            } else {
              const found = await this.client.settlements(sessionId);
              if (!this.stillCurrent(sessionId)) return;
              for (const settlement of found) this.cache.see(sessionId, settlement);
            }
            this.historyWindows.set(sessionId, historyWindow);
          } catch (cause) {
            error = agyStringsFor(this.snapshot.language).settlementFailed(messageOf(cause));
          }
        }
        if (!this.stillCurrent(sessionId)) return;
        const settlements = this.cache.list(sessionId);
        const observedAt = Date.now();
        const rows = reduceAgyStatus(catalog, settlements, observedAt, timeoutMs, historyWindow);
        this.lastCatalogKey = catalogKey2;
        this.lastLoadedSessionId = sessionId;
        this.publish({ status: "ready", rows, sessionId, historyWindow, observedAt, error, backgroundTimeoutMs: timeoutMs });
      } catch (cause) {
        if (!this.stillCurrent(sessionId)) return;
        this.publish({ status: "error", error: messageOf(cause) });
      }
    })();
    this.loading = run;
    return run.finally(() => {
      if (this.loading === run) {
        this.loading = void 0;
        this.loadingSessionId = void 0;
      }
    });
  }
  /** Remote interrupt with explicit success/failure text; never a silent no-op. */
  async stop(id) {
    if (this.snapshot.busy[id]) return;
    const sessionId = this.client.currentSessionId();
    const t = agyStringsFor(this.snapshot.language);
    this.publish({ busy: { ...this.snapshot.busy, [id]: true }, notice: void 0 });
    try {
      const result = await this.client.interrupt(id);
      if (!this.stillCurrent(sessionId)) return;
      if (result.ok) {
        this.publish({ notice: t.stopAccepted(id) });
        await this.load(true);
      } else this.publish({ notice: t.stopFailed(id, result.error ?? "") });
    } catch (cause) {
      if (this.stillCurrent(sessionId)) this.publish({ notice: t.stopFailed(id, messageOf(cause)) });
    } finally {
      const busy = { ...this.snapshot.busy };
      delete busy[id];
      if (this.stillCurrent(sessionId)) this.publish({ busy });
      else this.snapshot = { ...this.snapshot, busy };
    }
  }
};

// src/client/PanelVisibilityTab.tsx
var import_react4 = require("react");

// src/client/panel-visibility-state.ts
var PANEL_VISIBILITY_FIELDS = ["hidePresetsEntry", "hideAgyEntry"];
function checkedOf(snapshot, field) {
  const { user, value } = snapshot;
  if (user !== null && typeof user === "object") {
    const override = user[field];
    if (typeof override === "boolean") return override;
  }
  if (value !== null && typeof value === "object") {
    const effective = value[field];
    if (typeof effective === "boolean") return effective;
  }
  return false;
}
var WIDGET_MAX_ROWS_FIELD = "widgetMaxRows";
var WIDGET_MAX_ROWS_OPTIONS = Array.from(
  { length: SUBAGENT_WIDGET_ROW_MAX - SUBAGENT_WIDGET_ROW_MIN + 1 },
  (_, index) => SUBAGENT_WIDGET_ROW_MIN + index
);
function maxRowsOf(snapshot) {
  const read = (layer) => layer !== null && typeof layer === "object" ? layer[WIDGET_MAX_ROWS_FIELD] : void 0;
  const raw = read(snapshot.user) ?? read(snapshot.value);
  return raw === void 0 ? SUBAGENT_WIDGET_MAX_ROWS_DEFAULT : normalizeWidgetMaxRows(raw);
}

// src/client/PanelVisibilityTab.module.css
var PanelVisibilityTab_default = {
  tab: "PanelVisibilityTab_tab",
  row: "PanelVisibilityTab_row",
  control: "PanelVisibilityTab_control",
  select: "PanelVisibilityTab_select",
  title: "PanelVisibilityTab_title",
  desc: "PanelVisibilityTab_desc",
  hint: "PanelVisibilityTab_hint"
};

// src/client/PanelVisibilityTab.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
function PanelVisibilityTab({ subscribe, getSnapshot, set, language }) {
  const t = panelVisibilityStringsFor(language);
  const snapshot = (0, import_react4.useSyncExternalStore)(subscribe, getSnapshot);
  const [inFlight, setInFlight] = (0, import_react4.useState)(0);
  const [writeFailed, setWriteFailed] = (0, import_react4.useState)(false);
  const unavailable = snapshot.status !== "ready" || !snapshot.writable;
  const busy = inFlight > 0;
  const rows = [
    { field: PANEL_VISIBILITY_FIELDS[0], title: t.hidePresetsTitle, desc: t.hidePresetsDesc },
    { field: PANEL_VISIBILITY_FIELDS[1], title: t.hideAgyTitle, desc: t.hideAgyDesc }
  ];
  const commit = (field, next) => {
    if (unavailable) return;
    setInFlight((count) => count + 1);
    void Promise.resolve(set(field, next)).then((ok) => {
      setWriteFailed(ok === false);
    }, () => {
      setWriteFailed(true);
    }).finally(() => {
      setInFlight((count) => Math.max(0, count - 1));
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: PanelVisibilityTab_default.tab, "data-panel-visibility": "", "aria-busy": busy, children: [
    rows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: PanelVisibilityTab_default.row, "data-field": row.field, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: PanelVisibilityTab_default.control, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "input",
          {
            type: "checkbox",
            "data-visibility-field": row.field,
            "aria-label": row.title,
            "aria-busy": busy,
            disabled: unavailable,
            checked: checkedOf(snapshot, row.field),
            onChange: (event) => {
              commit(row.field, event.target.checked);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: PanelVisibilityTab_default.title, children: row.title })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: PanelVisibilityTab_default.desc, children: row.desc })
    ] }, row.field)),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: PanelVisibilityTab_default.row, "data-field": WIDGET_MAX_ROWS_FIELD, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: PanelVisibilityTab_default.control, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: PanelVisibilityTab_default.title, children: t.maxRowsTitle }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "select",
          {
            className: PanelVisibilityTab_default.select,
            "data-max-rows-field": WIDGET_MAX_ROWS_FIELD,
            "aria-label": t.maxRowsTitle,
            "aria-busy": busy,
            disabled: unavailable,
            value: maxRowsOf(snapshot),
            onChange: (event) => {
              commit(WIDGET_MAX_ROWS_FIELD, Number(event.target.value));
            },
            children: WIDGET_MAX_ROWS_OPTIONS.map((count) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: count, children: count }, count))
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: PanelVisibilityTab_default.desc, children: t.maxRowsDesc })
    ] }),
    writeFailed && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: PanelVisibilityTab_default.hint, role: "alert", children: t.writeFailed }),
    unavailable && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("p", { className: PanelVisibilityTab_default.hint, role: "status", children: t.disabledHint })
  ] });
}

// src/client/SubagentWidget.tsx
var import_react5 = require("react");
var import_dsh_client_ui_primitives3 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/subagent-widget-strings.ts
var zh2 = {
  title: "\u5B50\u667A\u80FD\u4F53",
  running: "\u8FD0\u884C\u4E2D",
  ended: "\u5DF2\u7ED3\u675F",
  unknown: "\u672A\u77E5",
  count: (running, total) => `${running} \u8FD0\u884C\u4E2D \u00B7 ${total} \u603B\u8BA1`,
  more: (count) => `+${count} \u66F4\u591A`,
  detailsUnavailable: "\u5F53\u524D\u5BBF\u4E3B\u65E0\u6CD5\u6253\u5F00\u5B50\u4F1A\u8BDD\u8BE6\u60C5",
  agyDetailsHidden: "\u5916\u90E8\u4EFB\u52A1\u9875\u7B7E\u5DF2\u9690\u85CF",
  turnsAndSteps: (turns, steps) => `${turns} \u8F6E ${steps} \u6B65`,
  unknownHint: "\u6682\u65F6\u65E0\u6CD5\u786E\u8BA4\u72B6\u6001"
};
var en2 = {
  title: "Subagents",
  running: "Running",
  ended: "Ended",
  unknown: "Unknown",
  count: (running, total) => `${running} running \u00B7 ${total} total`,
  more: (count) => `+${count} more`,
  detailsUnavailable: "This host cannot open subagent details",
  agyDetailsHidden: "The external tasks tab is hidden",
  turnsAndSteps: (turns, steps) => `${turns} turns \u00B7 ${steps} steps`,
  unknownHint: "Status is temporarily unavailable"
};
var ru2 = {
  title: "\u0421\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u044B",
  running: "\u0412\u044B\u043F\u043E\u043B\u043D\u044F\u0435\u0442\u0441\u044F",
  ended: "\u0417\u0430\u0432\u0435\u0440\u0448\u0451\u043D",
  unknown: "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u043E",
  count: (running, total) => `${running} \u0432\u044B\u043F\u043E\u043B\u043D\u044F\u0435\u0442\u0441\u044F \u00B7 ${total} \u0432\u0441\u0435\u0433\u043E`,
  more: (count) => `\u0415\u0449\u0451 ${count}`,
  detailsUnavailable: "\u042D\u0442\u043E\u0442 \u0445\u043E\u0441\u0442 \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043E\u0442\u043A\u0440\u044B\u0442\u044C \u0434\u0435\u0442\u0430\u043B\u0438 \u0441\u0443\u0431-\u0430\u0433\u0435\u043D\u0442\u0430",
  agyDetailsHidden: "\u0412\u043A\u043B\u0430\u0434\u043A\u0430 \u0432\u043D\u0435\u0448\u043D\u0438\u0445 \u0437\u0430\u0434\u0430\u0447 \u0441\u043A\u0440\u044B\u0442\u0430",
  turnsAndSteps: (turns, steps) => `${turns} \u043A\u0440\u0443\u0433\u043E\u0432 \u00B7 ${steps} \u0448\u0430\u0433\u043E\u0432`,
  unknownHint: "\u0421\u0442\u0430\u0442\u0443\u0441 \u0432\u0440\u0435\u043C\u0435\u043D\u043D\u043E \u043D\u0435\u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D"
};
var es2 = {
  title: "Subagentes",
  running: "En ejecuci\u00F3n",
  ended: "Finalizado",
  unknown: "Desconocido",
  count: (running, total) => `${running} en ejecuci\u00F3n \u00B7 ${total} en total`,
  more: (count) => `+${count} m\u00E1s`,
  detailsUnavailable: "Este host no puede abrir los detalles del subagente",
  agyDetailsHidden: "La pesta\u00F1a de tareas externas est\u00E1 oculta",
  turnsAndSteps: (turns, steps) => `${turns} turnos \u00B7 ${steps} pasos`,
  unknownHint: "El estado no est\u00E1 disponible temporalmente"
};
function subagentWidgetStringsFor(language) {
  switch (language) {
    case "en":
      return en2;
    case "ru":
      return ru2;
    case "es":
      return es2;
    case "zh":
      return zh2;
  }
}

// src/client/SubagentWidget.module.css
var SubagentWidget_default = {
  root: "SubagentWidget_root",
  body: "SubagentWidget_body",
  header: "SubagentWidget_header",
  title: "SubagentWidget_title",
  count: "SubagentWidget_count",
  list: "SubagentWidget_list",
  card: "SubagentWidget_card",
  rowTitle: "SubagentWidget_rowTitle",
  glyph: "SubagentWidget_glyph",
  check: "SubagentWidget_check",
  identity: "SubagentWidget_identity",
  detail: "SubagentWidget_detail",
  model: "SubagentWidget_model",
  meta: "SubagentWidget_meta",
  status: "SubagentWidget_status",
  elapsed: "SubagentWidget_elapsed",
  counts: "SubagentWidget_counts",
  more: "SubagentWidget_more",
  notice: "SubagentWidget_notice"
};

// src/client/SubagentWidget.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
function formatDuration(milliseconds) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1e3));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
function dotState(status) {
  if (status === "running") return "ongoing";
  return "idle";
}
function CheckGlyph() {
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("svg", { className: SubagentWidget_default.check, viewBox: "0 0 12 12", width: "12", height: "12", "aria-hidden": "true", focusable: "false", children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("path", { d: "M2.5 6.4 5 8.9 9.6 3.5", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" }) });
}
function elapsedOf(row, now) {
  const until = row.status === "running" ? now : row.evidenceAt;
  return Math.max(0, until - row.createdAt);
}
function SubagentWidgetDock({
  sessionId,
  controller,
  canOpenLocal,
  openLocal,
  canOpenAgy,
  openAgy
}) {
  const [notice, setNotice] = (0, import_react5.useState)();
  (0, import_react5.useEffect)(() => {
    controller.setSession(sessionId);
    controller.open();
    return () => {
      controller.close();
    };
  }, [controller, sessionId]);
  const snapshot = (0, import_react5.useSyncExternalStore)(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  if (snapshot.rows.length === 0) return null;
  const t = subagentWidgetStringsFor(snapshot.language);
  const statusLabel = (status) => status === "running" ? t.running : status === "ended" ? t.ended : t.unknown;
  const modelLabel = (row) => {
    if (row.model === void 0) return void 0;
    return row.effort === void 0 ? row.model : `${row.model} \u00B7 ${row.effort}`;
  };
  const counts = (row) => row.turns === void 0 || row.steps === void 0 ? void 0 : t.turnsAndSteps(row.turns, row.steps);
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("section", { className: SubagentWidget_default.root, "data-testid": "subagent-widget", "aria-label": t.title, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: SubagentWidget_default.body, children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: SubagentWidget_default.header, children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.title, children: t.title }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.count, "aria-live": "polite", children: t.count(snapshot.runningCount, snapshot.totalCount) })
    ] }),
    notice !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: SubagentWidget_default.notice, role: "status", children: notice }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: SubagentWidget_default.list, children: [
      snapshot.rows.map((row) => {
        const external = row.mode === "external";
        const canOpen = external ? canOpenAgy() : canOpenLocal();
        const unavailable = external ? t.agyDetailsHidden : t.detailsUnavailable;
        const open = () => {
          if (!canOpen) {
            setNotice(unavailable);
            return;
          }
          setNotice(void 0);
          try {
            if (external) openAgy();
            else openLocal({ parentSessionId: sessionId, childSessionId: row.id, mode: row.mode });
          } catch {
            setNotice(unavailable);
          }
        };
        return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
          "button",
          {
            type: "button",
            className: SubagentWidget_default.card,
            "data-status": row.status,
            "aria-disabled": canOpen ? void 0 : true,
            title: canOpen ? row.status === "unknown" ? t.unknownHint : void 0 : unavailable,
            onClick: open,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.glyph, "aria-hidden": "true", children: row.status === "ended" ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CheckGlyph, {}) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_dsh_client_ui_primitives3.StateDot, { state: dotState(row.status) }) }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: SubagentWidget_default.identity, children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.rowTitle, children: row.title }),
                row.detail !== void 0 && row.detail.trim() !== "" && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.detail, title: row.detail, children: row.detail }),
                modelLabel(row) !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.model, title: modelLabel(row), children: modelLabel(row) })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("span", { className: SubagentWidget_default.meta, children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.status, children: statusLabel(row.status) }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.elapsed, children: formatDuration(elapsedOf(row, snapshot.observedAt)) }),
                counts(row) !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: SubagentWidget_default.counts, children: counts(row) })
              ] })
            ]
          },
          row.id
        );
      }),
      snapshot.hiddenCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: SubagentWidget_default.more, children: t.more(snapshot.hiddenCount) })
    ] })
  ] }) });
}

// src/client/subagent-widget-status.ts
var SUBAGENT_WIDGET_MAX_ROWS = SUBAGENT_WIDGET_MAX_ROWS_DEFAULT;
var SUBAGENT_WIDGET_ENDED_LINGER_MS = 5e3;
function finiteTime(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function reduceSubagentWidget(catalog, sessions, settlements, now, backgroundTimeoutMs = Number.POSITIVE_INFINITY, stoppedAt = /* @__PURE__ */ new Map(), maxRows = SUBAGENT_WIDGET_MAX_ROWS, externalIdleAt = void 0) {
  const byId = /* @__PURE__ */ new Map();
  for (const row of catalog) {
    if (typeof row.id !== "string" || row.id === "") continue;
    if (finiteTime(row.createdAt) === void 0) continue;
    const previous = byId.get(row.id);
    if (previous === void 0 || row.createdAt >= previous.createdAt) byId.set(row.id, row);
  }
  const settledById = /* @__PURE__ */ new Map();
  for (const settlement of settlements) {
    if (typeof settlement?.senderSessionId !== "string" || settlement.senderSessionId === "") continue;
    const previous = settledById.get(settlement.senderSessionId);
    const previousAt = finiteTime(previous?.settledAt) ?? Number.NEGATIVE_INFINITY;
    const nextAt = finiteTime(settlement.settledAt) ?? Number.NEGATIVE_INFINITY;
    if (previous === void 0 || nextAt >= previousAt) settledById.set(settlement.senderSessionId, settlement);
  }
  const visible = [];
  for (const row of byId.values()) {
    const settlement = settledById.get(row.id);
    const fact = sessions[row.id];
    const settledAt = finiteTime(settlement?.settledAt) ?? row.createdAt;
    let status;
    let evidenceAt;
    if (row.mode === "external") {
      if (settlement !== void 0) {
        status = "ended";
        evidenceAt = settledAt;
      } else if (externalIdleAt !== void 0) {
        status = "unknown";
        evidenceAt = externalIdleAt;
      } else {
        const staleAt = row.createdAt + backgroundTimeoutMs + AGY_STALE_GRACE_MS;
        if (now > staleAt) {
          status = "unknown";
          evidenceAt = staleAt;
        } else {
          status = "running";
          evidenceAt = row.createdAt;
        }
      }
    } else if (fact?.running === true) {
      status = "running";
      evidenceAt = finiteTime(fact.updatedAt) ?? row.createdAt;
    } else if (settlement !== void 0 && (finiteTime(fact?.updatedAt) ?? 0) <= settledAt) {
      status = "ended";
      evidenceAt = settledAt;
    } else {
      status = "unknown";
      evidenceAt = Math.max(finiteTime(fact?.updatedAt) ?? 0, stoppedAt.get(row.id) ?? 0);
      if (evidenceAt === 0) continue;
    }
    const expiresAt = status === "running" ? void 0 : evidenceAt + SUBAGENT_WIDGET_ENDED_LINGER_MS;
    if (expiresAt !== void 0 && now >= expiresAt) continue;
    const title = ("name" in row ? row.name : void 0) || row.label || row.id;
    const summary = row.mode === "external" ? settlement?.summary : void 0;
    const detail = status === "ended" ? summary ?? (row.label !== void 0 && row.label !== title ? row.label : void 0) : row.label !== void 0 && row.label !== title ? row.label : void 0;
    visible.push({
      id: row.id,
      title,
      detail,
      mode: row.mode,
      status,
      createdAt: row.createdAt,
      evidenceAt,
      expiresAt,
      ...finiteTime(fact?.turns) === void 0 ? {} : { turns: fact?.turns },
      ...finiteTime(fact?.steps) === void 0 ? {} : { steps: fact?.steps },
      ...typeof fact?.model === "string" && fact.model !== "" ? { model: fact.model } : {},
      ...typeof fact?.effort === "string" && fact.effort !== "" ? { effort: fact.effort } : {}
    });
  }
  const rank = (row) => row.status === "running" ? 0 : row.status === "ended" ? 1 : 2;
  visible.sort((left, right) => rank(left) - rank(right) || right.evidenceAt - left.evidenceAt || right.createdAt - left.createdAt || left.id.localeCompare(right.id));
  const cap = Number.isSafeInteger(maxRows) && maxRows >= 1 ? maxRows : SUBAGENT_WIDGET_MAX_ROWS;
  return {
    rows: visible.slice(0, cap),
    hiddenCount: Math.max(0, visible.length - cap),
    totalCount: visible.length,
    runningCount: visible.filter((row) => row.status === "running").length
  };
}

// src/client/subagent-widget-state.ts
var TICK_MS = 1e3;
var EVENT_DEBOUNCE_MS = 250;
var PAGE_MIN_INTERVAL_MS = 3e3;
var PROJECTION_POLL_MS = 4e3;
function messageOf2(error) {
  return error instanceof Error ? error.message : String(error);
}
function definedOnly(projection) {
  const patch = {};
  if (projection.model !== void 0) patch.model = projection.model;
  if (projection.effort !== void 0) patch.effort = projection.effort;
  if (projection.turns !== void 0) patch.turns = projection.turns;
  if (projection.steps !== void 0) patch.steps = projection.steps;
  return patch;
}
function catalogKey(catalog) {
  return catalog.map((row) => `${row.id}:${row.createdAt}:${row.mode}`).join("|");
}
function sameRows(left, right) {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index];
    const b = right[index];
    if (a.id !== b.id || a.status !== b.status || a.title !== b.title || a.detail !== b.detail || a.createdAt !== b.createdAt || a.evidenceAt !== b.evidenceAt || a.model !== b.model || a.effort !== b.effort || a.turns !== b.turns || a.steps !== b.steps) return false;
  }
  return true;
}
var SubagentWidgetController = class {
  snapshot;
  listeners = /* @__PURE__ */ new Set();
  settlements = /* @__PURE__ */ new Map();
  /** Latest child projection per row; the session list itself carries no stats. */
  projections = /* @__PURE__ */ new Map();
  projectionReadAt = /* @__PURE__ */ new Map();
  projectionFinal = /* @__PURE__ */ new Set();
  /** Children this dock saw running; only their stop edge is admissible evidence. */
  seenRunning = /* @__PURE__ */ new Set();
  projectionPending = /* @__PURE__ */ new Set();
  client;
  /** Clock seam: tests drive throttling and expiry without waiting in real time. */
  now;
  sessionId;
  active = false;
  disposed = false;
  loading;
  loadingSessionId;
  pendingEvent;
  tick;
  unsubscribe;
  lastCatalog;
  lastSessions = {};
  lastCatalogKey;
  pageLoadedSession;
  lastParentUpdatedAt;
  lastPageAttemptAt = 0;
  /** Configured visible-row cap; the settings page can change it live. */
  maxRows = SUBAGENT_WIDGET_MAX_ROWS;
  /** Latched first "host reports zero external runs" observation; cleared when runs reappear. */
  externalIdleHint;
  /** A parent update asked for a page read that the throttle deferred. */
  pendingSoftPage = false;
  /**
   * When this controller first saw a child stop running. The Host's session-list
   * `updatedAt` is not a stop signal (it tracks prompt activity, and catalog rows
   * can report `0`), so the proof window is anchored to our own observation.
   */
  stoppedAt = /* @__PURE__ */ new Map();
  constructor(client, language = "zh", now = () => Date.now()) {
    this.client = client;
    this.now = now;
    this.snapshot = { rows: [], hiddenCount: 0, totalCount: 0, runningCount: 0, language, observedAt: 0 };
  }
  getSnapshot = () => this.snapshot;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  setLanguage = (language) => {
    if (this.snapshot.language !== language) this.publish({ language });
  };
  /** Apply the configured row cap; a live change re-renders the open dock at once. */
  setMaxRows = (rows) => {
    const next = normalizeWidgetMaxRows(rows);
    if (next === this.maxRows) return;
    this.maxRows = next;
    if (this.lastCatalog === void 0) return;
    this.reduce(this.now());
    this.hydrate();
  };
  publish(patch) {
    if (this.disposed) return;
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
  setSession(sessionId) {
    if (sessionId === this.sessionId) return;
    this.sessionId = sessionId;
    this.settlements.clear();
    this.stoppedAt.clear();
    this.projections.clear();
    this.projectionReadAt.clear();
    this.projectionFinal.clear();
    this.projectionPending.clear();
    this.seenRunning.clear();
    this.lastCatalog = void 0;
    this.lastSessions = {};
    this.lastCatalogKey = void 0;
    this.pageLoadedSession = void 0;
    this.lastParentUpdatedAt = void 0;
    this.lastPageAttemptAt = 0;
    this.pendingSoftPage = false;
    this.externalIdleHint = void 0;
    this.publish({ sessionId, rows: [], hiddenCount: 0, totalCount: 0, runningCount: 0, observedAt: this.now(), error: void 0 });
    if (this.active) void this.load(true);
  }
  open() {
    if (this.disposed || this.active) return;
    this.active = true;
    this.unsubscribe = this.client.subscribe(() => this.scheduleLoad());
    this.tick = setInterval(() => this.repaint(), TICK_MS);
    void this.load(true);
  }
  close() {
    this.active = false;
    this.unsubscribe?.();
    this.unsubscribe = void 0;
    if (this.tick !== void 0) {
      clearInterval(this.tick);
      this.tick = void 0;
    }
    if (this.pendingEvent !== void 0) {
      clearTimeout(this.pendingEvent);
      this.pendingEvent = void 0;
    }
  }
  dispose() {
    this.close();
    this.disposed = true;
    this.listeners.clear();
  }
  scheduleLoad() {
    if (!this.active || this.pendingEvent !== void 0) return;
    this.pendingEvent = setTimeout(() => {
      this.pendingEvent = void 0;
      void this.load(false);
    }, EVENT_DEBOUNCE_MS);
  }
  factsOf(catalog) {
    const facts = {};
    for (const row of catalog) {
      const base = this.client.session(row.id);
      const projection = this.projections.get(row.id);
      if (base === void 0) {
        facts[row.id] = void 0;
        continue;
      }
      facts[row.id] = projection === void 0 ? base : { ...base, ...definedOnly(projection) };
    }
    return facts;
  }
  timeoutMs() {
    const supplied = this.client.backgroundTimeoutMs();
    return typeof supplied === "number" && Number.isFinite(supplied) && supplied > 0 ? supplied : Number.POSITIVE_INFINITY;
  }
  /**
   * Whether the host still shows in-flight agy runs for this Session. The hint
   * is optional and untrusted: a missing method, an unknown Session, or a junk
   * value all mean "unknown", never "running" or "idle".
   */
  externalRunning(sessionId) {
    if (sessionId === void 0) return void 0;
    const supplied = this.client.activeExternalRuns?.(sessionId);
    return typeof supplied === "number" && Number.isFinite(supplied) && supplied >= 0 ? supplied > 0 : void 0;
  }
  /**
   * Latches the FIRST "this Session reports zero in-flight external runs"
   * observation so the retired row's expiry cannot be pushed away by later
   * re-reduces; any other answer clears the latch.
   */
  externalIdleAt() {
    const live = this.externalRunning(this.sessionId);
    if (live === false) return this.externalIdleHint ??= this.now();
    this.externalIdleHint = void 0;
    return void 0;
  }
  reduce(now) {
    const catalog = this.lastCatalog ?? [];
    const reduced = reduceSubagentWidget(catalog, this.lastSessions, [...this.settlements.values()], now, this.timeoutMs(), this.stoppedAt, this.maxRows, this.externalIdleAt());
    const next = {
      ...this.snapshot,
      rows: reduced.rows,
      hiddenCount: reduced.hiddenCount,
      totalCount: reduced.totalCount,
      runningCount: reduced.runningCount,
      observedAt: now
    };
    if (sameRows(this.snapshot.rows, next.rows)) {
      if (next.rows.some((row) => row.status === "running")) {
        this.publish({ observedAt: now });
        return;
      }
      this.snapshot = next;
      return;
    }
    this.publish(next);
  }
  /**
   * Record the stop edge of a child this dock actually watched run. First sight
   * of an already-idle child is NOT a stop: that would stamp a fresh timestamp
   * on hours-old history and keep resurrecting `unknown` rows on every mount.
   */
  trackStops(catalog, facts) {
    const now = this.now();
    for (const row of catalog) {
      const fact = facts[row.id];
      if (fact === void 0) continue;
      if (fact.running === true) {
        this.seenRunning.add(row.id);
        this.stoppedAt.delete(row.id);
      } else if (this.seenRunning.has(row.id) && !this.stoppedAt.has(row.id)) {
        this.stoppedAt.set(row.id, now);
        this.projectionFinal.delete(row.id);
      }
    }
  }
  /**
   * A local child that stopped running without a settlement yet: only the history
   * page can prove it ended. The Host neither bumps the parent's `updatedAt` when
   * a settlement notice lands nor reports a trustworthy child `updatedAt`, so the
   * window runs from the stop this controller observed. It ends with the row
   * itself: once the linger is over there is nothing left to label.
   */
  proofPending(catalog = this.lastCatalog, facts = this.lastSessions) {
    if (catalog === void 0) return false;
    const now = this.now();
    for (const row of catalog) {
      const fact = facts[row.id];
      if (fact === void 0 || fact.running === true) continue;
      if (this.settlements.has(row.id)) continue;
      const stoppedAt = this.stoppedAt.get(row.id);
      if (stoppedAt !== void 0 && now < stoppedAt + SUBAGENT_WIDGET_ENDED_LINGER_MS) return true;
    }
    return false;
  }
  /**
   * External rows have no local session fact, so {@link proofPending} skips
   * them and their settlement notice is the ONLY terminal proof. If the
   * parent-update event that carried the notice was missed — or an earlier
   * page read raced ahead of the durable write — the event-driven triggers
   * never fire again and the card would sit at "running" forever (observed on
   * a real agy run). While a live external row is still inside its background
   * deadline, keep re-reading the page at the same throttled cadence as the
   * panel instead of trusting events alone.
   */
  externalProofPending(catalog = this.lastCatalog) {
    if (catalog === void 0) return false;
    if (this.externalRunning(this.sessionId) === false) return false;
    const deadline = this.timeoutMs();
    const now = this.now();
    for (const row of catalog) {
      if (row.mode !== "external" || this.settlements.has(row.id)) continue;
      if (now <= row.createdAt + deadline + AGY_STALE_GRACE_MS) return true;
    }
    return false;
  }
  /**
   * Read the child's own projections (model selection and whole-log turn/step
   * counts) without opening its conversation. The session list carries neither,
   * so a running child is re-read at {@link PROJECTION_POLL_MS} and a stopped one
   * exactly once, to freeze its final totals.
   */
  hydrate() {
    if (this.disposed || this.sessionId === void 0) return;
    const catalog = this.lastCatalog;
    if (catalog === void 0) return;
    const now = this.now();
    const visible = new Set(this.snapshot.rows.map((row) => row.id));
    const wanted = catalog.filter((row) => {
      if (row.mode === "external" || !visible.has(row.id)) return false;
      const fact = this.lastSessions[row.id];
      if (fact === void 0 || this.projectionPending.has(row.id)) return false;
      if (fact.running === true) {
        const readAt = this.projectionReadAt.get(row.id);
        return readAt === void 0 || now - readAt >= PROJECTION_POLL_MS;
      }
      return !this.projectionFinal.has(row.id);
    });
    if (wanted.length === 0) return;
    for (const row of wanted) this.projectionPending.add(row.id);
    void Promise.all(wanted.map(async (row) => {
      const value = await Promise.resolve().then(() => this.client.projections(row.id)).catch(() => void 0);
      if (this.disposed) return;
      this.projectionPending.delete(row.id);
      this.projectionReadAt.set(row.id, this.now());
      if (value === void 0) return;
      this.projections.set(row.id, value);
      if (this.lastSessions[row.id]?.running !== true) this.projectionFinal.add(row.id);
    })).then(() => {
      if (this.disposed || this.lastCatalog === void 0) return;
      this.lastSessions = this.factsOf(this.lastCatalog);
      this.reduce(this.now());
    });
  }
  repaint() {
    if (!this.active) return;
    const now = this.now();
    if (this.sessionId !== void 0 && this.lastCatalog !== void 0 && this.snapshot.rows.length > 0) {
      this.reduce(now);
      this.hydrate();
    }
    if (now - this.lastPageAttemptAt >= PAGE_MIN_INTERVAL_MS && (this.pendingSoftPage || this.proofPending() || this.externalProofPending())) {
      void this.load(false);
    }
  }
  load(withRefresh) {
    const sessionId = this.sessionId;
    if (this.disposed || sessionId === void 0) return Promise.resolve();
    if (this.loading !== void 0 && this.loadingSessionId === sessionId) return this.loading;
    this.loadingSessionId = sessionId;
    const run = (async () => {
      try {
        if (withRefresh) await this.client.refresh(sessionId);
        if (this.disposed || sessionId !== this.sessionId) return;
        const catalog = this.client.catalog(sessionId);
        const facts = this.factsOf(catalog);
        const nextCatalogKey = catalogKey(catalog);
        const parentUpdatedAt = this.client.session(sessionId)?.updatedAt;
        const now = this.now();
        if (parentUpdatedAt !== this.lastParentUpdatedAt) this.pendingSoftPage = true;
        this.trackStops(catalog, facts);
        const shouldPage = this.pageLoadedSession !== sessionId || this.lastCatalogKey !== nextCatalogKey || (this.pendingSoftPage || this.proofPending(catalog, facts) || this.externalProofPending(catalog)) && now - this.lastPageAttemptAt >= PAGE_MIN_INTERVAL_MS;
        let error = this.snapshot.error;
        if (shouldPage) {
          try {
            const page = await this.client.page(sessionId);
            if (this.disposed || sessionId !== this.sessionId) return;
            for (const settlement of page.settlements) {
              const previous = this.settlements.get(settlement.senderSessionId);
              const previousAt = previous?.settledAt ?? Number.NEGATIVE_INFINITY;
              const nextAt = settlement.settledAt ?? Number.NEGATIVE_INFINITY;
              if (previous === void 0 || nextAt >= previousAt) this.settlements.set(settlement.senderSessionId, settlement);
            }
            this.pageLoadedSession = sessionId;
            this.lastPageAttemptAt = this.now();
            this.pendingSoftPage = false;
            error = void 0;
          } catch (cause) {
            this.lastPageAttemptAt = this.now();
            error = messageOf2(cause);
          }
        }
        if (this.disposed || sessionId !== this.sessionId) return;
        this.lastCatalog = catalog;
        this.lastSessions = facts;
        this.lastCatalogKey = nextCatalogKey;
        this.lastParentUpdatedAt = parentUpdatedAt;
        this.publish({ sessionId, error, observedAt: this.now() });
        this.reduce(this.now());
        this.hydrate();
      } catch (cause) {
        if (!this.disposed && sessionId === this.sessionId) this.publish({ error: messageOf2(cause) });
      }
    })();
    this.loading = run;
    return run.finally(() => {
      if (this.loading === run) {
        this.loading = void 0;
        this.loadingSessionId = void 0;
      }
    });
  }
};

// src/client/index.ts
var PANEL_ID = "subagent-presets";
var PANEL_LABEL = "\u5B50\u667A\u80FD\u4F53";
var SETTINGS_NAMESPACE = "dsh-subagent-registry";
var RESYNC_MS = 3e3;
var inject = ["slots", "layout", "connection", "remote", "remote.session", "remote.models", "remote.subagents", "sessions"];
function SubagentIcon({ size }) {
  const edge = typeof size === "number" && size > 0 ? size : 16;
  return (0, import_react6.createElement)(
    "svg",
    {
      width: edge,
      height: edge,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true"
    },
    (0, import_react6.createElement)("circle", { cx: 6.5, cy: 5, r: 2 }),
    (0, import_react6.createElement)("path", { d: "M6.5 7v12" }),
    (0, import_react6.createElement)("path", { d: "M6.5 11c3.5 0 3.5-4.5 7-4.5" }),
    (0, import_react6.createElement)("path", { d: "M6.5 11c3.5 0 3.5 4.5 7 4.5" }),
    (0, import_react6.createElement)("circle", { cx: 16.5, cy: 6.5, r: 2 }),
    (0, import_react6.createElement)("circle", { cx: 16.5, cy: 15.5, r: 2 })
  );
}
var failureText = (error) => {
  if (error && typeof error === "object" && typeof error.message === "string") return error.message;
  if (error && typeof error === "object" && typeof error.code === "string") return error.code;
  return String(error);
};
function currentSessionIdOf(ctx) {
  const list = ctx.sessions.list.getSnapshot();
  const rows = Object.values(list.byId);
  return rows.find((row) => (row.retainedBy.mainView ?? 0) > 0)?.id;
}
function readSubagentCatalog(ctx, sessionId) {
  const values = ctx.sessions.list.getSnapshot().projectionsBySession[sessionId]?.values;
  const raw = values?.subagentCatalog;
  if (!Array.isArray(raw)) return [];
  const rows = [];
  for (const value of raw) {
    if (value === null || typeof value !== "object") continue;
    const candidate = value;
    if (typeof candidate.id !== "string" || candidate.id === "") continue;
    if (typeof candidate.createdAt !== "number" || !Number.isFinite(candidate.createdAt)) continue;
    const label = typeof candidate.label === "string" ? candidate.label : void 0;
    const name = typeof candidate.name === "string" ? candidate.name : void 0;
    const base = { id: candidate.id, createdAt: candidate.createdAt };
    switch (candidate.mode) {
      case "one-shot":
        rows.push({ ...base, mode: "one-shot", ...label === void 0 ? {} : { label } });
        break;
      case "continuable":
        rows.push({ ...base, mode: "continuable", label: label ?? "", ...name === void 0 ? {} : { name } });
        break;
      case "external":
        rows.push({ ...base, mode: "external", ...label === void 0 ? {} : { label }, ...name === void 0 ? {} : { name } });
        break;
      case "unknown":
        rows.push({ ...base, mode: "unknown", ...label === void 0 ? {} : { label } });
        break;
      default:
        break;
    }
  }
  return rows;
}
async function readSettlementPage(ctx, sessionId) {
  const request = { address: { kind: "session", sessionId }, maxMessages: 200 };
  const result = await ctx.remote.session.page(request);
  if (!result.ok) throw new Error(failureText(result.error));
  const found = [];
  let earliestTime = null;
  for (const record of result.value.records) {
    const time = record.event.time;
    if (typeof time === "number" && Number.isFinite(time) && (earliestTime === null || time < earliestTime)) earliestTime = time;
    if (record.event.type !== "user/message") continue;
    const settlement = parseSettlement(record.event.data);
    if (settlement !== void 0) found.push({
      ...settlement,
      ...typeof time === "number" && Number.isFinite(time) ? { settledAt: time } : {}
    });
  }
  return { settlements: found, hasMore: result.value.hasMore, earliestTime };
}
function agyClientOf(ctx, backgroundTimeoutMs) {
  return {
    currentSessionId: () => currentSessionIdOf(ctx),
    catalog(sessionId) {
      return readSubagentCatalog(ctx, sessionId).flatMap((row) => row.mode === "external" ? [{ id: row.id, createdAt: row.createdAt, mode: "external", label: row.label, name: row.name }] : []);
    },
    async page(sessionId) {
      return readSettlementPage(ctx, sessionId);
    },
    async settlements(sessionId) {
      return (await readSettlementPage(ctx, sessionId)).settlements;
    },
    backgroundTimeoutMs,
    async refresh(sessionId) {
      await ctx.sessions.refreshProjections(sessionId);
    },
    async interrupt(id) {
      try {
        const result = await ctx.remote.subagents.interruptByUser(id);
        return result.ok ? { ok: true } : { ok: false, error: failureText(result.error) };
      } catch (cause) {
        return { ok: false, error: failureText(cause) };
      }
    },
    subscribe(listener) {
      return ctx.sessions.list.subscribe(listener);
    }
  };
}
function modelLabelReader(ctx) {
  const catalog = () => ctx.remote.models.catalog();
  let loading;
  const load = () => loading ??= catalog().then((result) => {
    const labels = /* @__PURE__ */ new Map();
    if (!result.ok || result.value === void 0) return labels;
    for (const group of result.value.groups) {
      for (const entry of group.models) {
        const efforts = new Map((entry.reasoning?.efforts ?? []).map((item) => [item.id, item.name]));
        const fallback = entry.reasoning?.defaultEffort;
        labels.set(`${group.id}\0${entry.id}`, {
          name: entry.name,
          effort: (id) => {
            const wanted = id ?? fallback;
            return wanted === void 0 ? void 0 : efforts.get(wanted) ?? wanted;
          }
        });
      }
    }
    return labels;
  }).catch(() => /* @__PURE__ */ new Map());
  return async (provider, model, effortId) => {
    const entry = (await load()).get(`${provider}\0${model}`);
    const effort = entry?.effort(effortId);
    return { model: entry?.name ?? model, ...effort === void 0 ? {} : { effort } };
  };
}
function readModelSelection(value) {
  if (value === null || typeof value !== "object") return void 0;
  const record = value;
  const candidate = record.lastUsed ?? record.next;
  if (candidate === null || typeof candidate !== "object") return void 0;
  const selection = candidate;
  if (typeof selection.provider !== "string" || typeof selection.model !== "string") return void 0;
  return {
    provider: selection.provider,
    model: selection.model,
    ...typeof selection.reasoningEffort === "string" ? { reasoningEffort: selection.reasoningEffort } : {}
  };
}
function readSessionStats(value) {
  if (value === null || typeof value !== "object") return {};
  const record = value;
  const count = (field) => {
    const raw = record[field];
    return typeof raw === "number" && Number.isFinite(raw) ? raw : void 0;
  };
  const turns = count("turns");
  const steps = count("steps");
  return { ...turns === void 0 ? {} : { turns }, ...steps === void 0 ? {} : { steps } };
}
async function readChildProjection(ctx, labels, sessionId) {
  const request = { sessionId };
  const result = await ctx.remote.session.projections(request);
  if (!result.ok || result.value === null) return {};
  const values = result.value.values;
  const selection = readModelSelection(values.modelSelection);
  const stats = readSessionStats(values.sessionStats);
  return { ...stats, ...selection === void 0 ? {} : await labels(selection.provider, selection.model, selection.reasoningEffort) };
}
function widgetClientOf(ctx, backgroundTimeoutMs, activeExternalRuns) {
  const labels = modelLabelReader(ctx);
  return {
    catalog: (sessionId) => readSubagentCatalog(ctx, sessionId),
    projections: (sessionId) => readChildProjection(ctx, labels, sessionId),
    session(sessionId) {
      const row = ctx.sessions.list.getSnapshot().byId[sessionId];
      return row === void 0 ? void 0 : { running: row.running, updatedAt: row.updatedAt };
    },
    page: (sessionId) => readSettlementPage(ctx, sessionId),
    async refresh(sessionId) {
      await ctx.sessions.refreshProjections(sessionId);
    },
    backgroundTimeoutMs,
    activeExternalRuns,
    subscribe: (listener) => ctx.sessions.list.subscribe(listener)
  };
}
function SubagentPage({ controller, agyController, tabRequest, showPresets, showAgy, language, initialActive, onActiveChange }) {
  const resolveActive = (wanted) => {
    if (wanted === "presets" && !showPresets) return showAgy ? "agy" : "presets";
    if (wanted === "agy" && !showAgy) return showPresets ? "presets" : "agy";
    return wanted;
  };
  const [active, setActive] = (0, import_react6.useState)(() => resolveActive(initialActive ?? (showPresets ? "presets" : "agy")));
  const [focusedTab, setFocusedTab] = (0, import_react6.useState)();
  const tabRefs = (0, import_react6.useRef)({});
  const choose = (next) => {
    setActive(next);
    onActiveChange?.(next);
  };
  (0, import_react6.useEffect)(() => {
    const next = resolveActive(active);
    if (next !== active) {
      setActive(next);
      onActiveChange?.(next);
    }
  }, [active, showPresets, showAgy]);
  const requested = (0, import_react6.useSyncExternalStore)(
    tabRequest?.subscribe ?? (() => () => {
    }),
    tabRequest?.getSnapshot ?? (() => ({ tab: "presets", seq: 0 })),
    tabRequest?.getSnapshot ?? (() => ({ tab: "presets", seq: 0 }))
  );
  const requestedSeq = requested.seq;
  (0, import_react6.useEffect)(() => {
    if (requestedSeq === 0) return;
    const next = resolveActive(requested.tab);
    setActive(next);
    onActiveChange?.(next);
  }, [requestedSeq]);
  if (!showPresets && !showAgy) return null;
  const t = agyStringsFor(language);
  const tabKeys = [];
  if (showPresets) tabKeys.push("presets");
  if (showAgy) tabKeys.push("agy");
  const tab = (key, label) => (0, import_react6.createElement)("button", {
    key,
    type: "button",
    role: "tab",
    id: `${PANEL_ID}-${key}-tab`,
    "aria-selected": active === key,
    "aria-controls": active === key ? `${PANEL_ID}-${key}-panel` : void 0,
    tabIndex: active === key ? 0 : -1,
    ref: (button) => {
      tabRefs.current[key] = button;
    },
    onFocus: () => setFocusedTab(key),
    onBlur: () => setFocusedTab((current) => current === key ? void 0 : current),
    onClick: () => choose(key),
    onKeyDown: (event) => {
      const index = tabKeys.indexOf(key);
      let next;
      if (event.key === "ArrowRight") next = tabKeys[(index + 1) % tabKeys.length];
      else if (event.key === "ArrowLeft") next = tabKeys[(index - 1 + tabKeys.length) % tabKeys.length];
      else if (event.key === "Home") next = tabKeys[0];
      else if (event.key === "End") next = tabKeys.at(-1);
      if (next === void 0) return;
      event.preventDefault();
      choose(next);
      tabRefs.current[next]?.focus();
    },
    style: {
      appearance: "none",
      border: 0,
      borderBottom: active === key ? "2px solid var(--dsw-alias-brand-primary)" : "2px solid transparent",
      background: "transparent",
      color: active === key ? "var(--dsw-alias-label-primary)" : "var(--dsw-alias-label-secondary)",
      font: "inherit",
      fontSize: 13,
      padding: "8px 4px",
      cursor: "pointer",
      outline: focusedTab === key ? "2px solid var(--dsw-focus-ring-color, var(--dsw-alias-brand-primary))" : void 0,
      outlineOffset: focusedTab === key ? 2 : void 0
    }
  }, label);
  return (0, import_react6.createElement)(
    "div",
    { style: { display: "flex", flexDirection: "column", height: "100%", minWidth: 0 } },
    (0, import_react6.createElement)(
      "div",
      { role: "tablist", "aria-label": `${t.tabPresets} / ${t.tabAgy}`, style: { display: "flex", gap: 20, padding: "0 24px", borderBottom: "1px solid var(--dsw-alias-border-l1)" } },
      showPresets && tab("presets", t.tabPresets),
      showAgy && tab("agy", t.tabAgy)
    ),
    active === "presets" && showPresets && (0, import_react6.createElement)("div", {
      role: "tabpanel",
      id: `${PANEL_ID}-presets-panel`,
      "aria-labelledby": `${PANEL_ID}-presets-tab`,
      style: { flex: 1, minHeight: 0, minWidth: 0 }
    }, (0, import_react6.createElement)(PresetsPage, { controller })),
    active === "agy" && showAgy && (0, import_react6.createElement)("div", {
      role: "tabpanel",
      id: `${PANEL_ID}-agy-panel`,
      "aria-labelledby": `${PANEL_ID}-agy-tab`,
      style: { flex: 1, minHeight: 0, minWidth: 0 }
    }, (0, import_react6.createElement)(AgyPage, { controller: agyController }))
  );
}
function apply(ctx) {
  const client = {
    async call(endpoint, payload) {
      const result = await ctx.connection.rpc.call(PRESETS_CHANNEL, `${PRESETS_ENDPOINT_PREFIX}${endpoint}`, payload);
      if (!result.ok) throw new Error(result.error.message);
      return result.value;
    },
    async models() {
      const result = await ctx.remote.models.catalog();
      if (!result.ok) throw new Error(result.error.message);
      return result.value;
    }
  };
  const controller = new PresetsController(client);
  const browserLanguage = typeof navigator === "undefined" ? void 0 : navigator.language;
  const fallbackLanguage = browserLanguage?.toLowerCase().startsWith("en") ? "en" : "zh";
  let agyBackgroundTimeoutMs;
  let agyActiveRunsByParent;
  const agyController = new AgyController(agyClientOf(ctx, () => agyBackgroundTimeoutMs), fallbackLanguage);
  const widgetController = new SubagentWidgetController(
    widgetClientOf(ctx, () => agyBackgroundTimeoutMs, (sessionId) => {
      const runs = sessionId === void 0 ? void 0 : agyActiveRunsByParent?.[sessionId];
      return typeof runs === "number" && Number.isFinite(runs) && runs >= 0 ? runs : void 0;
    }),
    fallbackLanguage
  );
  let tabRequest = { tab: "presets", seq: 0 };
  const tabRequestListeners = /* @__PURE__ */ new Set();
  const tabRequestSource = {
    subscribe(listener) {
      tabRequestListeners.add(listener);
      return () => {
        tabRequestListeners.delete(listener);
      };
    },
    getSnapshot: () => tabRequest
  };
  const requestTab = (tab) => {
    tabRequest = { tab, seq: tabRequest.seq + 1 };
    for (const listener of [...tabRequestListeners]) listener();
  };
  let openLocalSubagent;
  ctx.inject?.(["uiWorkspace"], (workspaceCtx) => {
    workspaceCtx.effect(() => {
      openLocalSubagent = (address) => workspaceCtx.uiWorkspace.openSession(address);
      return () => {
        openLocalSubagent = void 0;
      };
    }, "subagent-registry: widget detail navigation");
  });
  const visibilityListeners = /* @__PURE__ */ new Set();
  const subscribeVisibility = (listener) => {
    visibilityListeners.add(listener);
    return () => {
      visibilityListeners.delete(listener);
    };
  };
  ctx.inject?.(["configForms"], (settingsCtx) => {
    const visibilityForm = settingsCtx.configForms.get(SETTINGS_NAMESPACE);
    const subscribe = (listener) => visibilityForm.subscribe(listener);
    const getSnapshot = () => visibilityForm.getSnapshot();
    const set = (field, value) => visibilityForm.set(field, value);
    const configuredLanguage = () => {
      const snapshot = visibilityForm.getSnapshot();
      const read = (layer) => layer !== null && typeof layer === "object" ? layer.language : void 0;
      const raw = read(snapshot.user) ?? read(snapshot.value);
      return raw !== void 0 && LANGUAGES.includes(raw) ? raw : fallbackLanguage;
    };
    settingsCtx.effect(() => {
      let activeLanguage = configuredLanguage();
      const registerTab = (language) => settingsCtx.slots.inject("settings.section", () => settingsCtx.slots.register({
        name: "settings.section",
        id: SETTINGS_NAMESPACE,
        order: 60,
        label: panelVisibilityStringsFor(language).tabLabel,
        inject: () => ({ subscribe, getSnapshot, set, language: configuredLanguage() })
      }, PanelVisibilityTab));
      let disposeTab = registerTab(activeLanguage);
      const unsubForm = visibilityForm.subscribe(() => {
        for (const listener of [...visibilityListeners]) listener();
        const next = configuredLanguage();
        if (next !== activeLanguage) {
          activeLanguage = next;
          disposeTab?.();
          disposeTab = registerTab(next);
        }
      });
      return () => {
        unsubForm();
        disposeTab?.();
      };
    }, "subagent-registry: plugin settings tab");
  });
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "@aiwayds/dsh-subagent-registry";
    style.textContent = __PRESETS_CSS__;
    document.head.append(style);
    return () => {
      style.remove();
      controller.dispose();
    };
  }, "subagent-presets: style and controller");
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "@aiwayds/dsh-subagent-registry:agy";
    style.textContent = __AGY_CSS__;
    document.head.append(style);
    return () => {
      style.remove();
      agyController.dispose();
    };
  }, "subagent-presets: agy style and controller");
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "@aiwayds/dsh-subagent-registry:settings";
    style.textContent = __SETTINGS_CSS__;
    document.head.append(style);
    return () => {
      style.remove();
    };
  }, "subagent-registry: settings tab style");
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = "@aiwayds/dsh-subagent-registry:widget";
    style.textContent = __WIDGET_CSS__;
    document.head.append(style);
    return () => {
      style.remove();
      widgetController.dispose();
    };
  }, "subagent-registry: widget style and controller");
  ctx.effect(() => {
    let disposed = false;
    let poll;
    let registered = false;
    let disposers = [];
    let activeTab = "presets";
    let visibility = { showPresets: true, showAgy: true, language: fallbackLanguage };
    let appliedKey;
    const keyOf = (value) => `${value.showPresets}:${value.showAgy}`;
    const unregisterAll = () => {
      for (; disposers.length > 0; ) disposers.pop()?.();
      registered = false;
      appliedKey = void 0;
    };
    const register = () => {
      if (disposed || !visibility.showPresets && !visibility.showAgy) return;
      const disposeMain = ctx.slots.inject("main", () => ctx.slots.register({
        name: "main",
        key: PANEL_ID,
        inject: () => ({
          controller,
          agyController,
          tabRequest: tabRequestSource,
          showPresets: visibility.showPresets,
          showAgy: visibility.showAgy,
          language: visibility.language,
          initialActive: activeTab,
          onActiveChange: (tab) => {
            activeTab = tab;
          }
        })
      }, SubagentPage));
      if (typeof disposeMain === "function") disposers.push(disposeMain);
      const disposeSidebar = ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
        name: "sidebar.panellist",
        id: PANEL_ID,
        label: PANEL_LABEL,
        order: 50
      }, SubagentIcon));
      if (typeof disposeSidebar === "function") disposers.push(disposeSidebar);
      const disposeWidget = ctx.slots.inject("conversation.input.dock", () => {
        try {
          return ctx.slots.register({
            name: "conversation.input.dock",
            id: "subagent-status",
            order: 6,
            inject: () => ({
              controller: widgetController,
              canOpenLocal: () => openLocalSubagent !== void 0,
              openLocal: (address) => {
                openLocalSubagent?.(address);
              },
              canOpenAgy: () => visibility.showAgy,
              openAgy: () => {
                activeTab = "agy";
                requestTab("agy");
                ctx.layout.selectPanel(PANEL_ID);
              }
            })
          }, SubagentWidgetDock);
        } catch {
          return () => {
          };
        }
      });
      if (typeof disposeWidget === "function") disposers.push(disposeWidget);
      registered = true;
      appliedKey = keyOf(visibility);
    };
    const sync = (next) => {
      if (disposed) return;
      const nextKey = keyOf(next);
      if (registered && appliedKey === nextKey) {
        visibility = next;
        return;
      }
      if (registered) unregisterAll();
      visibility = next;
      register();
    };
    const readFacts = (value) => {
      const supplied = value[AGY_LIST_TIMEOUT_FIELD];
      agyBackgroundTimeoutMs = typeof supplied === "number" && Number.isFinite(supplied) ? supplied : void 0;
      const suppliedRuns = value.agyActiveRuns;
      if (suppliedRuns !== null && typeof suppliedRuns === "object") {
        const runs = {};
        for (const [key, runCount] of Object.entries(suppliedRuns)) {
          if (typeof runCount === "number" && Number.isFinite(runCount) && runCount >= 0) runs[key] = runCount;
        }
        agyActiveRunsByParent = runs;
      } else {
        agyActiveRunsByParent = void 0;
      }
      const suppliedLanguage = value.language;
      const language = suppliedLanguage && LANGUAGES.includes(suppliedLanguage) ? suppliedLanguage : fallbackLanguage;
      agyController.setLanguage(language);
      widgetController.setLanguage(language);
      widgetController.setMaxRows(value.widgetMaxRows);
      void widgetController.load(false);
      return {
        showPresets: value.sidebar?.presets !== false,
        showAgy: value.sidebar?.agy !== false,
        language
      };
    };
    const resync = async () => {
      if (disposed) return;
      try {
        const reply = await client.call("list", null);
        if (reply.ok && !disposed) sync(readFacts(reply.value));
      } catch {
      }
    };
    const unsubVisibility = subscribeVisibility(() => {
      void resync();
    });
    void (async () => {
      let initial = { showPresets: true, showAgy: true, language: fallbackLanguage };
      try {
        const reply = await client.call("list", null);
        if (reply.ok) initial = readFacts(reply.value);
      } catch {
      }
      if (disposed) return;
      visibility = initial;
      sync(initial);
      if (typeof setInterval === "function") {
        poll = setInterval(() => {
          void resync();
        }, RESYNC_MS);
        poll?.unref?.();
      }
    })();
    return () => {
      disposed = true;
      unsubVisibility();
      if (poll !== void 0) clearInterval(poll);
      unregisterAll();
    };
  }, "subagent-presets: live conditional tabbed registration");
}

return module.exports;}});
