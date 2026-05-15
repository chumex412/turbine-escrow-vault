use anchor_lang::prelude::*;

declare_id!("J6gF6VmdM6RHcRyz4JfgZooueVh445wB4VZQQxHxAMp4");

#[program]
pub mod turbine_escrow_vault {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        msg!("Greetings from: {:?}", ctx.program_id);
        Ok(())
    }
}

#[derive(Accounts)]
pub struct Initialize {}
